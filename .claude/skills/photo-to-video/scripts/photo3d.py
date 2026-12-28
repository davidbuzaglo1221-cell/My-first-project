"""One photo -> a vertical shot with a real moving camera (depth parallax, not generated footage).

photo3d.py IN OUT.mp4 [--move arc|push|pull|vertigo|rise] [--seconds 5] [--strength 1.0] [--light 0.5] [--dust 0.5] [--size 1080x1920]
"""
import argparse, os, subprocess
import cv2, numpy as np, onnxruntime as ort

D = os.environ.get("PHOTO3D_HOME", os.path.expanduser("~/.cache/photo3d"))
MEAN, STD = np.float32([.485, .456, .406]), np.float32([.229, .224, .225])


def run(name, *xs):
    s = ort.InferenceSession(f"{D}/{name}.onnx", providers=["CPUExecutionProvider"])
    return s.run(None, {i.name: x for i, x in zip(s.get_inputs(), xs)})[0]


def tensor(img, w, h):
    x = cv2.resize(img, (w, h), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255
    return ((x - MEAN) / STD).transpose(2, 0, 1)[None].astype(np.float32)


def fit(img, W, H):
    h, w = img.shape[:2]
    k = max(W / w, H / h)
    img = cv2.resize(img, (round(w * k), round(h * k)), interpolation=cv2.INTER_LANCZOS4 if k > 1 else cv2.INTER_AREA)
    y, x = (img.shape[0] - H) // 2, (img.shape[1] - W) // 2
    return img[y:y + H, x:x + W]


def analyse(img):
    H, W = img.shape[:2]
    k = 518 / min(H, W)
    d = run("depth", tensor(img, round(W * k / 14) * 14, round(H * k / 14) * 14))[0]
    d = cv2.resize(d, (W, H), interpolation=cv2.INTER_CUBIC)
    lo, hi = np.percentile(d, [1, 99])
    d = np.clip((d - lo) / (hi - lo + 1e-6), 0, 1).astype(np.float32)
    a = run("matte", tensor(img, 1024, 1024))[0, 0]
    if a.min() < -.01 or a.max() > 1.01:
        a = 1 / (1 + np.exp(-a))
    a = np.clip(cv2.resize(a, (W, H), interpolation=cv2.INTER_CUBIC), 0, 1).astype(np.float32)
    return d, a


def clean_plate(img, d, a):
    """The scene without the subject, and its depth."""
    H, W = img.shape[:2]
    hole = cv2.dilate((a > .04).astype(np.uint8), np.ones((31, 31), np.uint8))
    x = cv2.resize(img, (512, 512), interpolation=cv2.INTER_AREA)[..., ::-1].astype(np.float32) / 255
    m = (cv2.resize(hole, (512, 512)) > 0).astype(np.float32)
    o = run("lama", x.transpose(2, 0, 1)[None], m[None, None])[0].transpose(1, 2, 0)
    if o.max() < 2:
        o = o * 255
    o = cv2.resize(np.clip(o, 0, 255)[..., ::-1], (W, H), interpolation=cv2.INTER_CUBIC)
    s = cv2.GaussianBlur(hole.astype(np.float32), (0, 0), 12)[..., None]
    s = np.maximum(s, hole[..., None])
    plate = img * (1 - s) + o * s
    q = cv2.resize(d, (W // 8, H // 8)); mq = cv2.resize(hole, (W // 8, H // 8))
    bd = cv2.inpaint((q * 255).astype(np.uint8), mq, 5, cv2.INPAINT_TELEA).astype(np.float32) / 255
    return plate.astype(np.float32), cv2.GaussianBlur(cv2.resize(bd, (W, H), interpolation=cv2.INTER_CUBIC), (0, 0), 20)


def warp(layers, depth, cam, grid, f):
    """Backward warp by fixed-point search: where in the photo does each output pixel come from?"""
    H, W = depth.shape
    X, Y = grid
    tx, ty, tz = map(float, cam)
    sx, sy = X.copy(), Y.copy()
    for _ in range(4):
        z = cv2.remap(depth, sx, sy, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE) - f
        g = 1 + tz * (z + .55)
        sx = (X - W / 2 - tx * z * W) / g + W / 2
        sy = (Y - H / 2 - ty * z * W) / g + H / 2
    return [cv2.remap(l, sx, sy, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT_101) for l in layers]


def path(move, t, k):
    e = .5 - .5 * np.cos(np.pi * t)  # eases in and out
    breathe = .004 * np.sin(2 * np.pi * t * 1.3)
    s = 2 * e - 1
    return {
        "arc": (.10 * k * s, .012 * k * np.sin(np.pi * e) + breathe, .10 * k * np.sin(np.pi * e) + .06),
        "push": (.02 * k * s, breathe, .06 + .32 * k * e),
        "pull": (.02 * k * s, breathe, .38 * k - .32 * k * e),
        "vertigo": (0, breathe, .04 + .42 * k * e),
        "rise": (.02 * k * s, -.075 * k * s, .10 + .08 * k * e),
    }[move]


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("photo"); p.add_argument("out")
    p.add_argument("--move", default="arc", choices=["arc", "push", "pull", "vertigo", "rise"])
    p.add_argument("--seconds", type=float, default=5); p.add_argument("--strength", type=float, default=1)
    p.add_argument("--light", type=float, default=.5); p.add_argument("--dust", type=float, default=.5)
    p.add_argument("--size", default="1080x1920"); p.add_argument("--fps", type=int, default=30)
    o = p.parse_args()
    W, H = map(int, o.size.split("x"))
    img = cv2.imread(o.photo)
    if img is None:
        raise SystemExit(f"cannot read {o.photo}")
    img = fit(img, W, H)
    d, a = analyse(img)
    cover = float((a > .5).mean())
    solid = .02 < cover < .9
    if not solid:  # a place or an object filling the frame: one continuous surface
        a = np.ones_like(a)
    plate, bd = clean_plate(img, d, a) if solid else (img.astype(np.float32), d)
    core = cv2.erode((a > .9).astype(np.uint8), np.ones((9, 9), np.uint8)).astype(np.float32)
    # the subject's own relief, spread outwards so hair and edges travel with the head
    w = cv2.GaussianBlur(core, (0, 0), 18) + 1e-4
    fd = cv2.GaussianBlur(d * core, (0, 0), 18) / w if solid else cv2.GaussianBlur(cv2.dilate(d, np.ones((15, 15))), (0, 0), 9)
    if solid:
        n = cv2.GaussianBlur(cv2.GaussianBlur(d * core, (0, 0), 5) / (cv2.GaussianBlur(core, (0, 0), 5) + 1e-4), (0, 0), 3)
        fd = np.where(core > 0, n, fd).astype(np.float32); fd = cv2.GaussianBlur(fd, (0, 0), 4)
        bd = np.minimum(bd, np.percentile(fd[core > 0], 5) - .05).astype(np.float32)
    focus = float(np.median(fd[core > 0])) if solid else float(np.median(fd))
    print(f"subject covers {cover:.0%}, focus {focus:.2f}, layers {2 if solid else 1}", flush=True)

    r = cv2.GaussianBlur(fd, (0, 0), 6)
    nx, ny = -cv2.Sobel(r, cv2.CV_32F, 1, 0, ksize=5) * W / 40, -cv2.Sobel(r, cv2.CV_32F, 0, 1, ksize=5) * W / 40
    nz = 1 / np.sqrt(nx ** 2 + ny ** 2 + 1); nx *= nz; ny *= nz
    fg = np.dstack([img.astype(np.float32), a]); norm = np.dstack([nx, ny])
    grid = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    vign = 1 - .28 * np.clip(((grid[0] / W - .5) ** 2 * 1.6 + (grid[1] / H - .5) ** 2 * 1.4) * 2, 0, 1)[..., None]
    rng = np.random.default_rng(3)
    dust = rng.random((int(70 * o.dust), 5)); grains = [rng.normal(0, 1, (H // 2, W // 2)).astype(np.float32) for _ in range(6)]
    n = round(o.seconds * o.fps)
    enc = subprocess.Popen(["ffmpeg", "-v", "error", "-y", "-f", "rawvideo", "-pix_fmt", "bgr24", "-s", f"{W}x{H}", "-r", str(o.fps), "-i", "-",
                            "-c:v", "libx264", "-preset", "medium", "-crf", "16", "-pix_fmt", "yuv420p", "-movflags", "+faststart", o.out], stdin=subprocess.PIPE)
    for i in range(n):
        t = i / max(1, n - 1)
        cam = path(o.move, t, o.strength)
        bcam = (cam[0], cam[1], -.12 * o.strength * (.5 - .5 * np.cos(np.pi * t)) + .1) if o.move == "vertigo" else cam
        f_, nm = warp([fg, norm], fd, cam, grid, focus)
        if solid:
            b_, = warp([plate], bd, bcam, grid, focus)
            b_ = cv2.GaussianBlur(b_, (0, 0), 2.2)
            al = np.clip(f_[..., 3:], 0, 1)
        else:
            b_, al = f_[..., :3], 1
        la = -.9 + 1.8 * t  # a soft light that travels across the relief
        lit = np.clip(nm[..., 0] * np.sin(la * 1.2) - nm[..., 1] * .35, -.5, .9)[..., None]
        s_ = np.clip(f_[..., :3], 0, 255) * (1 + o.light * lit)
        out = b_ * (1 - al) + s_ * al
        for x, y, z, ph, sz in dust:
            px = ((x + cam[0] * (z * 2 - .6) + .03 * np.sin(6.28 * (ph + t * .4))) % 1) * W
            py = ((y - t * .05 * (1 + z)) % 1) * H
            rad = 1.5 + 5 * z * sz
            x0, y0 = int(px), int(py); q = int(rad * 3) + 1
            if q <= x0 < W - q and q <= y0 < H - q:
                yy, xx = np.mgrid[-q:q + 1, -q:q + 1]
                glow = np.exp(-(xx ** 2 + yy ** 2) / (rad ** 2))[..., None] * (24 + 26 * np.sin(6.28 * (ph + t)))
                out[y0 - q:y0 + q + 1, x0 - q:x0 + q + 1] += np.clip(glow, 0, 60) * np.float32([.75, .9, 1])
        out = out * vign + cv2.resize(grains[i % 6], (W, H))[..., None] * 3.2
        enc.stdin.write(np.clip(out, 0, 255).astype(np.uint8).tobytes())
    enc.stdin.close()
    if enc.wait():
        raise SystemExit("ffmpeg failed")
    print(f"wrote {o.out}: {n / o.fps:.1f}s {W}x{H}")


main()
