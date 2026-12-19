"""INPUT video -> analysis -> matte -> layout -> set + lights -> grade -> QC -> OUTPUT.

Pass 1 (cached in MASKS/<project>/): alpha for every frame + per-frame stats
         (person box, edge cuts, face box, camera motion). Done once per video.
Pass 2 (fast to repeat): composite on the chosen set with the chosen lights.
"""
from __future__ import annotations

import copy
import os
import hashlib
import json
import time
from pathlib import Path

import cv2
import numpy as np

from . import backgrounds, layout as layout_mod, look, media, qc
from .matte import FallbackMatter, Matter, estimate_foreground

VERSION = "1.1"
ROOT = Path(__file__).resolve().parent.parent
VIDEO_EXT = {".mp4", ".mov", ".m4v", ".mkv", ".avi", ".webm"}


def log(msg):
    print(msg, flush=True)


# ------------------------------------------------------------------ presets
def load_preset(pid: str) -> dict:
    p = ROOT / "PRESETS" / f"{pid}.json"
    if not p.exists():
        ids = ", ".join(sorted(x.stem for x in (ROOT / "PRESETS").glob("*.json")))
        raise KeyError(f"סגנון תאורה לא נמצא: {pid}. קיימים: {ids}")
    return json.loads(p.read_text(encoding="utf-8"))


def list_presets():
    return [json.loads(p.read_text(encoding="utf-8")) for p in sorted((ROOT / "PRESETS").glob("*.json"))]


def brand() -> dict:
    p = ROOT / "BACKGROUNDS" / "brand.json"
    return json.loads(p.read_text(encoding="utf-8")) if p.exists() else {}


def apply_overrides(preset: dict, ov: dict) -> dict:
    """Simple controls from the panel/CLI on top of a preset.

    light_intensity (0..2, multiplies every light), light_color (#hex, replaces key colour),
    light_angle (deg), shadow_type, shadow_intensity, effects (0..2: rim, haze, bloom, grain),
    bg_blur, plus any dotted path, e.g. {"rim.color": "#88AAFF"}.
    """
    p = copy.deepcopy(preset)
    li = ov.get("light_intensity")
    if li is not None:
        for k in ("key", "fill", "spot", "window"):
            p[k]["intensity"] = p[k].get("intensity", 0) * float(li)
    if ov.get("light_color"):
        p["key"]["color"] = ov["light_color"]
    if ov.get("light_angle") is not None:
        p["key"]["angle"] = float(ov["light_angle"])
    if ov.get("shadow_type"):
        p["shadow"]["type"] = ov["shadow_type"]
    if ov.get("shadow_intensity") is not None:
        p["shadow"]["intensity"] = float(ov["shadow_intensity"])
    fx = ov.get("effects")
    if fx is not None:
        fx = float(fx)
        p["rim"]["intensity"] = p["rim"].get("intensity", 0) * fx
        p["haze"]["intensity"] = p["haze"].get("intensity", 0) * fx
        p["grade"]["bloom"] = p["grade"].get("bloom", 0) * fx
        p["grade"]["grain"] = p["grade"].get("grain", 0) * min(fx, 1.5)
    if ov.get("bg_blur") is not None:
        p["bg"]["blur"] = float(ov["bg_blur"])
    for k, v in ov.items():
        if "." in k:
            cur = p
            parts = k.split(".")
            for part in parts[:-1]:
                cur = cur.setdefault(part, {})
            cur[parts[-1]] = v
    return p


# ------------------------------------------------------------------ pass 1
def project_name(src: Path) -> str:
    st = src.stat()
    h = hashlib.sha1(f"{src.name}{st.st_size}{int(st.st_mtime)}".encode()).hexdigest()[:6]
    safe = "".join(c if c.isalnum() or c in "-_" else "-" for c in src.stem)[:40]
    return f"{safe}-{h}"


def _face_cascade():
    return cv2.CascadeClassifier(cv2.data.haarcascades + "haarcascade_frontalface_default.xml")


def analyze_and_matte(src: Path, smooth: float = 0.6) -> dict:
    info = media.probe(src)
    proj = project_name(src)
    mdir = ROOT / "MASKS" / proj
    mdir.mkdir(parents=True, exist_ok=True)
    stats_p = mdir / "stats.json"
    if stats_p.exists():
        st = json.loads(stats_p.read_text())
        if st.get("version") == VERSION and st.get("smooth") == smooth and (mdir / "alpha.mkv").exists():
            log("  המסכה כבר קיימת מהפעם הקודמת, משתמש בה")
            return st
    crop = media.detect_bars(info)
    if crop:
        log(f"  זוהו פסים שחורים בתמונה, עובדים רק על אזור התמונה ({crop[2]}x{crop[3]})")
    w, h = media.work_size(info, crop=crop)
    log(f"  ניתוח והפרדה: {info.frames} פריימים, {w}x{h}, {info.fps:.2f} פריימים בשנייה")
    try:
        matter, model = Matter(ROOT / "ASSETS" / "models", w, h, smooth=smooth), "rvm-mobilenetv3"
    except Exception as e:  # pragma: no cover
        log(f"  אזהרה: מודל ההפרדה לא נטען ({e}); עובר לשיטת גיבוי באיכות נמוכה יותר")
        matter, model = FallbackMatter(), "fallback-grabcut"
    writer = media.FrameWriter(mdir / "alpha.mkv", w, h, info.fps_str, gray_lossless=True)
    casc = _face_cascade()
    frames, prev_a, prev_g, cam = [], None, None, [0.0, 0.0]
    t0 = time.time()
    bg_acc = np.zeros(3, np.float64)
    bg_n = 0
    for i, rgb in enumerate(media.FrameReader(info, w, h, crop=crop)):
        a = matter(rgb)
        a8 = (a * 255 + 0.5).astype(np.uint8)
        writer.write(a8)
        m = a > 0.25
        rows, cols = np.where(m.any(1))[0], np.where(m.any(0))[0]
        box = [int(cols[0]), int(rows[0]), int(cols[-1]) + 1, int(rows[-1]) + 1] if rows.size else None
        edge = {"left": float((a[:, :3] > 0.5).mean()), "right": float((a[:, -3:] > 0.5).mean()),
                "top": float((a[:3, :] > 0.5).mean()), "bottom": float((a[-3:, :] > 0.5).mean())}
        g = cv2.cvtColor(cv2.resize(rgb, (w // 4, h // 4), interpolation=cv2.INTER_AREA), cv2.COLOR_RGB2GRAY).astype(np.float32)
        a4 = cv2.resize(a, (w // 4, h // 4), interpolation=cv2.INTER_AREA)
        rec = {"i": i, "box": box, "area": float(a.mean()), "edge": edge}
        if i % 5 == 0:  # colour of the original background (for spill removal)
            bgpx = rgb[a < 0.03]
            if bgpx.size > 300:
                bg_acc += bgpx.reshape(-1, 3).mean(0) / 255.0
                bg_n += 1
        if prev_a is not None:
            rec["alpha_diff"] = float(np.abs(a4 - prev_a).mean())
            rec["img_diff"] = float(np.abs(g - prev_g).mean() / 255)
            # camera motion from the background only (person masked out)
            bgm = (a4 < 0.1).astype(np.float32)
            if bgm.mean() > 0.15:
                fill_p = prev_g * bgm + (1 - bgm) * prev_g[bgm > 0].mean()
                fill_c = g * bgm + (1 - bgm) * g[bgm > 0].mean()
                win = cv2.createHanningWindow(g.shape[::-1], cv2.CV_32F)
                (dx, dy), resp = cv2.phaseCorrelate(fill_p, fill_c, win)
                if resp > 0.08 and abs(dx) < g.shape[1] * 0.2:
                    cam[0] += dx * 4
                    cam[1] += dy * 4
        rec["cam"] = [round(cam[0], 2), round(cam[1], 2)]
        if i % 3 == 0:
            gs = cv2.cvtColor(rgb, cv2.COLOR_RGB2GRAY)
            sc = 360 / max(1, min(w, h))
            small = cv2.resize(gs, (int(w * sc), int(h * sc)))
            faces = casc.detectMultiScale(small, 1.1, 5, minSize=(24, 24))
            if len(faces):
                fx, fy, fw, fh = max(faces, key=lambda f: f[2] * f[3])
                rec["face"] = [fx / sc, fy / sc, (fx + fw) / sc, (fy + fh) / sc]
        frames.append(rec)
        prev_a, prev_g = a4, g
        if i % 50 == 0 and i:
            el = time.time() - t0
            log(f"    {i}/{info.frames} פריימים ({el / i:.2f} שניות לפריים)")
    writer.close()
    _fill_faces(frames, w, h)
    st = {"version": VERSION, "smooth": smooth, "model": model, "project": proj, "info": info.to_dict(),
          "work_w": w, "work_h": h, "crop": crop, "frames": frames,
          "orig_bg": (bg_acc / max(1, bg_n)).round(4).tolist()}
    st["summary"] = summarize(st)
    stats_p.write_text(json.dumps(st))
    log(f"  ההפרדה הסתיימה ב-{time.time() - t0:.0f} שניות")
    return st


def _fill_faces(frames, w, h):
    """Interpolate face boxes between detections; if never found, estimate the head from the matte."""
    idx = [k for k, f in enumerate(frames) if "face" in f]
    for k, f in enumerate(frames):
        if "face" in f:
            f["face_src"] = "detected"
            continue
        if idx:
            j = min(idx, key=lambda q: abs(q - k))
            f["face"] = frames[j]["face"]
            f["face_src"] = "nearest"
        elif f["box"]:
            x0, y0, x1, y1 = f["box"]
            bw = x1 - x0
            hw = min(bw * 0.38, (y1 - y0) * 0.3)
            cx = (x0 + x1) / 2
            f["face"] = [cx - hw / 2, y0 + hw * 0.15, cx + hw / 2, y0 + hw * 1.35]
            f["face_src"] = "estimated"
    # temporal smoothing of the face box (no jumping light on the face)
    arr = np.array([f.get("face", [0, 0, 0, 0]) for f in frames], np.float32)
    if len(arr) > 4:
        k = np.ones(7, np.float32) / 7
        pad = np.pad(arr, ((3, 3), (0, 0)), mode="edge")
        sm = np.stack([np.convolve(pad[:, c], k, mode="valid") for c in range(4)], 1)
        for f, b in zip(frames, sm):
            if "face" in f:
                f["face"] = [float(v) for v in b]


def summarize(st: dict) -> dict:
    info, frames = st["info"], st["frames"]
    w, h = st["work_w"], st["work_h"]
    boxes = [f["box"] for f in frames if f["box"]]
    if not boxes:
        return {"person": False}
    b = np.array(boxes)
    union = [float(b[:, 0].min()), float(b[:, 1].min()), float(b[:, 2].max()), float(b[:, 3].max())]
    touches = {k: max(f["edge"][k] for f in frames) > 0.004 for k in ("left", "right", "top", "bottom")}
    faces = [f for f in frames if f.get("face_src") == "detected"]
    face_h = float(np.median([f["face"][3] - f["face"][1] for f in faces])) / h if faces else 0.0
    person_h = float(np.median(b[:, 3] - b[:, 1])) / h
    cams = np.array([f["cam"] for f in frames])
    cam_range = float(np.abs(cams - cams.mean(0)).max()) / max(w, h) if len(cams) else 0
    jitter = float(np.abs(np.diff(cams, axis=0)).mean()) / max(w, h) if len(cams) > 1 else 0
    if cam_range < 0.004:
        camera = "static"
    elif cam_range > 0.06:
        camera = "moving"
    else:
        camera = "handheld"
    if face_h > 0.22 or (touches["left"] and touches["right"]):
        shot = "closeup"
    elif touches["bottom"] and person_h > 0.45:
        shot = "medium"
    elif not touches["bottom"] and person_h > 0.5:
        shot = "full_body"
    else:
        shot = "wide"
    rgb_mean = None
    return {"person": True, "union_box": union, "touches": touches, "face_h": round(face_h, 3),
            "person_h": round(person_h, 3), "camera": camera, "camera_range": round(cam_range, 4),
            "camera_jitter": round(jitter, 5), "shot": shot, "faces_found": len(faces) > 0,
            "orientation": "vertical" if info["height"] > info["width"] else "horizontal", "rgb_mean": rgb_mean}


VIDEO_TYPES = {
    "talking_head": "דיבור למצלמה (פודקאסט / הסבר)",
    "full_body": "גוף מלא (אימון / תנועה / סטייל)",
    "vlog": "וולוג / מצלמה ביד",
    "portrait": "דיוקן קרוב",
}


def suggest(st: dict) -> dict:
    s, info = st["summary"], st["info"]
    if not s.get("person"):
        return {"type": "unknown", "preset": brand().get("default_preset", "luxury-studio"),
                "background": brand().get("default_background", "dark-office"), "why": "לא זוהה אדם בבירור"}
    b = brand()
    if s["camera"] in ("handheld", "moving") and s["shot"] != "full_body":
        vt = "vlog"
    elif s["shot"] in ("full_body", "wide"):
        vt = "full_body"
    elif s["shot"] == "closeup" and not info["has_audio"]:
        vt = "portrait"
    else:
        vt = "talking_head"
    pick = {
        "talking_head": (b.get("default_preset", "luxury-studio"), b.get("default_background", "dark-office"),
                         "דיבור למצלמה: סגנון המותג, חם מלפנים וקר מאחור"),
        "full_body": ("rim-lighting", "studio-modern", "גוף מלא: קו אור מאחור מפריד את הגוף, וצל מגע על הרצפה"),
        "vlog": ("golden-hour", "wood-warm", "מצלמה ביד: אור רך וסלחני, הרקע זז עם המצלמה"),
        "portrait": ("split-lighting", "dark-minimal", "דיוקן קרוב בלי דיבור: תאורת צד דרמטית"),
    }[vt]
    aspect = b.get("default_aspect", "9:16")
    return {"type": vt, "type_he": VIDEO_TYPES[vt], "preset": pick[0], "background": pick[1], "why": pick[2],
            "aspect": aspect}


# ------------------------------------------------------------------ pass 2
class _done:
    def __init__(self, v):
        self.v = v

    def result(self):
        return self.v


def despill(F, a, orig_bg):
    """Remove the old background's colour cast from the person's edges (green/blue screen, coloured walls)."""
    if not orig_bg:
        return F
    bg = np.array(orig_bg, np.float32)
    ch = int(np.argmax(bg))
    others = [c for c in range(3) if c != ch]
    dominance = bg[ch] - bg[others].max()
    if dominance < 0.06:  # neutral background: nothing to remove
        return F
    edge = np.clip((1 - a) * 4, 0, 1) * (a > 0.01)
    edge = cv2.GaussianBlur(edge.astype(np.float32), (0, 0), 3)
    if dominance > 0.12 and ch in (1, 2):  # green/blue screen: keyer despill on the whole person
        strength = np.ones_like(a)
        soft = np.clip((0.995 - a) * 6, 0, 1)  # edges: strict limit, solid body: gentle
        limit = F[..., others].max(-1) * (1 - soft) + F[..., others].mean(-1) * soft
    else:  # a coloured wall: only the soft edge
        strength = np.clip(dominance * 4, 0, 1) * edge
        limit = F[..., others].mean(-1) + 0.02
    G = F.copy()
    G[..., ch] = np.minimum(F[..., ch], limit) * strength + F[..., ch] * (1 - strength)
    return G



def _feather(alpha, lay: layout_mod.Layout, W, H, src_w, src_h):
    """Fade camera-cut edges that float inside the canvas (never a hard straight line)."""
    if not any(lay.feather.values()):
        return alpha
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    s = lay.scale
    sx0, sy0, sx1, sy1 = lay.ox, lay.oy, lay.ox + src_w * s, lay.oy + src_h * s
    f = np.ones_like(alpha)
    band = 0.07 * min(W, H)
    if lay.feather["left"]:
        f *= np.clip((xs - sx0) / band, 0, 1)
    if lay.feather["right"]:
        f *= np.clip((sx1 - xs) / band, 0, 1)
    if lay.feather["top"]:
        f *= np.clip((ys - sy0) / band, 0, 1)
    if lay.feather["bottom"]:
        f *= np.clip((sy1 - ys) / (band * 1.5), 0, 1)
    return alpha * f ** 1.5


def render(src: Path, preset_id: str | None = None, bg_id: str | None = None, aspect: str | None = None,
           overrides: dict | None = None, draft: bool = False, preview_frames: list[int] | None = None,
           subject_scale: float = 1.0, smooth: float = 0.6, out_name: str | None = None) -> dict:
    src = Path(src)
    st = analyze_and_matte(src, smooth=smooth)
    info = media.VideoInfo(**st["info"])
    sug = suggest(st)
    b = brand()
    user_preset = preset_id
    preset_id = preset_id or sug["preset"]
    preset = load_preset(preset_id)
    bg_id = bg_id or (preset.get("background") if user_preset else sug["background"]) or b.get("default_background")
    aspect = aspect or sug.get("aspect") or b.get("default_aspect", "9:16")
    ov = dict(overrides or {})
    p = apply_overrides(preset, ov)
    if b.get("grade_overrides") and not ov.get("no_brand"):
        for k, v in b["grade_overrides"].items():
            p["grade"].setdefault(k, v)
            if k in ("saturation",):
                p["grade"][k] = min(p["grade"][k], v)
    s = st["summary"]
    if not s.get("person"):
        raise RuntimeError("לא זוהה אדם בסרטון. צריך סרטון שבו רואים אותך בבירור.")
    sw, sh = st["work_w"], st["work_h"]
    lay = layout_mod.compute(sw, sh, s["union_box"], s["touches"], aspect, subject_scale=subject_scale)
    W, H = lay.canvas_w, lay.canvas_h
    if draft:  # half-size quick look
        f = 0.5
        lay = layout_mod.Layout(int(W * f) // 2 * 2, int(H * f) // 2 * 2, lay.scale * f, lay.ox * f, lay.oy * f,
                                lay.touches, lay.feather, lay.upscale_warning)
        W, H = lay.canvas_w, lay.canvas_h
    grid = look.Grid(W, H)
    bg_meta, bg_img = backgrounds.get(ROOT, bg_id)
    p["bg"].setdefault("focus_x", bg_meta.get("focus_x", 0.5))
    pad = 0.06
    bg_big = look.prepare_background(bg_img, W, H, p, pad=pad)
    PH, PW = bg_big.shape[:2]
    # static lighting of the set: computed once on the oversized plate
    big_grid = look.Grid(PW, PH)
    cache_bg: dict = {}
    bg_lit_big = look.light_background(bg_big, big_grid, p, cache_bg)
    win_subject = None
    if p.get("window", {}).get("intensity", 0) > 0 and p["window"].get("on_subject", 0) > 0:
        win_subject = look.window_pattern(grid, p["window"])

    proj_dir = ROOT / "PROJECTS" / st["project"]
    proj_dir.mkdir(parents=True, exist_ok=True)
    frames = st["frames"]
    n_total = len(frames)
    want = set(preview_frames) if preview_frames else None
    tmp_out = None
    writer = None
    if want is None:
        tag = out_name or f"{src.stem}__{preset_id}__{bg_id}__{aspect.replace(':', 'x')}{'__draft' if draft else ''}"
        tmp_out = proj_dir / f"{tag}.render.mp4"
        writer = media.FrameWriter(tmp_out, W, H, info.fps_str, audio_src=info, preset="medium" if draft else "slow")
    collector = qc.Collector(W, H, lay, n_total)
    cache_g: dict = {}
    parallax = 0.55
    cams = np.array([f["cam"] for f in frames], np.float32)
    cams -= cams.mean(0) if len(cams) else 0
    previews = {}
    t0 = time.time()
    src_reader = media.FrameReader(info, sw, sh, crop=st.get("crop"))
    a_reader = media.FrameReader(info, sw, sh, gray=True, path=str(ROOT / "MASKS" / st["project"] / "alpha.mkv"))
    M = np.float32([[lay.scale, 0, lay.ox], [0, lay.scale, lay.oy]])
    interp = cv2.INTER_LANCZOS4 if lay.scale > 1 else cv2.INTER_AREA
    log(f"  הרכבה: {W}x{H}, סגנון {p['name_he']}, רקע {bg_meta['name_he']}")
    def do_frame(i, rgb, a8):
        fr = frames[min(i, n_total - 1)]
        a = a8.astype(np.float32) / 255.0
        F = estimate_foreground(rgb, a)
        F = despill(F, a, st.get("orig_bg"))
        Fc = cv2.warpAffine(F, M, (W, H), flags=interp, borderMode=cv2.BORDER_REPLICATE)
        ac = cv2.warpAffine(a, M, (W, H), flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)
        ac = _feather(np.clip(ac, 0, 1), lay, W, H, sw, sh)
        box_c = lay.map_box(fr["box"]) if fr["box"] else (W * 0.3, H * 0.2, W * 0.7, H)
        face_c = lay.map_box(fr["face"]) if fr.get("face") else None
        # set: follow the real camera (parallax) inside the padded plate
        dx, dy = (-cams[i] * lay.scale * parallax) if i < len(cams) else (0, 0)
        x = int(np.clip(PW / 2 - W / 2 + dx, 0, PW - W))
        y = int(np.clip(PH / 2 - H / 2 + dy, 0, PH - H))
        bgf = bg_lit_big[y:y + H, x:x + W]
        fmask = look.face_ellipse(grid, face_c)
        lit, rim_add, spill = look.light_subject(Fc, ac, box_c, fmask, grid, p)
        if win_subject is not None:
            ws = float(p["window"]["on_subject"]) * float(p["window"]["intensity"])
            pat = win_subject[..., None]
            if fmask is not None:
                pat = pat * (1 - 0.4 * fmask[..., None]) + 0.4 * fmask[..., None] * pat.mean()
            lit = lit * (1 - ws * 0.6 + ws * 1.3 * pat)
        bgs = look.shadow_on_set(bgf, ac, box_c, grid, p, None)
        if spill is not None:
            bgs = bgs + spill * (1 - ac[..., None])
        # light wrap: the set's light bleeds a little over the edges (what makes it look "shot there")
        edge = np.clip(ac - look._blur(ac, 4 * grid.k, down=1), 0, 1)[..., None] * 1.5
        wrap = look._blur(bgs, 12 * grid.k) * edge * float(p.get("light_wrap", 0.35))
        A = ac[..., None]
        comp = lit * A + bgs * (1 - A) + wrap
        if rim_add is not None:
            comp = comp + rim_add * np.clip(A * 1.2, 0, 1)
        out = look.grade(comp, grid, p, i, cache_g)
        out8 = (out * 255 + 0.5).astype(np.uint8)
        collector.add(i, ac, lit, comp, out, Fc, rgb, a, fmask, box_c, M, bgs)
        return out8

    import concurrent.futures as cf
    from collections import deque
    workers = 1 if want is not None else max(1, min(4, (os.cpu_count() or 2)))
    pool = cf.ThreadPoolExecutor(workers)
    pending: deque = deque()
    first = True

    def drain(limit):
        while len(pending) > limit:
            j, fut = pending.popleft()
            out8 = fut.result()
            if want is not None:
                previews[j] = out8
            else:
                writer.write(out8)
            if want is None and j % 50 == 0 and j:
                el = time.time() - t0
                log(f"    {j}/{n_total} ({el / j:.2f} שניות לפריים, נשארו בערך {el / j * (n_total - j) / 60:.1f} דקות)")

    for i, (rgb, a8) in enumerate(zip(src_reader, a_reader)):
        if want is not None and i not in want:
            if i > max(want):
                break
            continue
        if first:
            first = False
            pending.append((i, _done(do_frame(i, rgb, a8))))  # first frame alone: fills the shared caches
        else:
            pending.append((i, pool.submit(do_frame, i, rgb, a8)))
        drain(workers * 2)
    drain(0)
    pool.shutdown()
    src_reader.close()
    a_reader.close()
    result = {"project": st["project"], "preset": preset_id, "background": bg_id, "aspect": aspect,
              "layout": lay.to_dict(), "suggestion": sug, "summary": s, "params": p}
    if want is not None:
        result["previews"] = previews
        result["qc_partial"] = collector.report(st)
        return result
    writer.close()
    rep = collector.report(st)
    rep.update(qc.check_sync(info, tmp_out))
    rep = qc.finalize(rep)
    ROOT.joinpath("OUTPUT").mkdir(exist_ok=True)
    final = ROOT / "OUTPUT" / tmp_out.name.replace(".render.mp4", ".mp4")
    k = 2
    while final.exists():
        final = final.with_name(final.stem.split("__v")[0] + f"__v{k}.mp4")
        k += 1
    tmp_out.replace(final)
    result.update({"output": str(final), "qc": rep, "seconds": round(time.time() - t0, 1)})
    (proj_dir / f"{final.stem}.json").write_text(json.dumps({k: v for k, v in result.items() if k != "params"} |
                                                           {"params": p}, ensure_ascii=False, indent=1, default=str))
    qc.contact_sheet(src, final, proj_dir / f"{final.stem}__before-after.jpg")
    return result
