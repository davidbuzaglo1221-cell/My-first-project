"""Lighting + shadows + colour grade, per frame, on the composed canvas.

All lights share one parameter set (the brief's list):
  color, intensity, x, y (position 0..1), angle (deg: 0 = light from the right,
  90 = from above, 180 = from the left), softness (0..1), blur (px at 1080p), opacity (0..1)

Light on the person is modelled in 2.5D from the matte: a pseudo-normal map (round body,
flat centre) + a planar falloff across the body. This is an approximation of relighting,
not a 3D scan - so the face is protected: light colour and level on the face are limited
by `face_protect` and QC verifies it.
"""
from __future__ import annotations

import math

import cv2
import numpy as np


def hex2rgb(h: str | list) -> np.ndarray:
    if isinstance(h, (list, tuple)):
        return np.array(h, np.float32)
    h = h.lstrip("#")
    return np.array([int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)], np.float32)


def _blur(img, sigma, down=4):
    """Large gaussian blur computed at reduced size (fast, visually identical)."""
    if sigma < 1:
        return img
    h, w = img.shape[:2]
    d = max(1, min(down, int(sigma // 3) or 1))
    small = cv2.resize(img, (max(1, w // d), max(1, h // d)), interpolation=cv2.INTER_AREA)
    small = cv2.GaussianBlur(small, (0, 0), sigma / d)
    return cv2.resize(small, (w, h), interpolation=cv2.INTER_LINEAR)


def _dir(angle_deg):
    a = math.radians(angle_deg)
    return math.cos(a), -math.sin(a)  # image y grows downward


class Grid:
    def __init__(self, W, H):
        self.W, self.H = W, H
        ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
        self.u = xs / W
        self.v = ys / H
        self.k = H / 1080.0  # pixel params are authored at 1080p


# ---------------------------------------------------------------- static background
def prepare_background(bg_rgb: np.ndarray, W: int, H: int, p: dict, pad: float = 0.06) -> np.ndarray:
    """Cover-fit, depth-of-field blur, exposure/tint. Returned slightly oversized for camera moves."""
    bgp = p.get("bg", {})
    PW, PH = int(W * (1 + 2 * pad)), int(H * (1 + 2 * pad))
    h, w = bg_rgb.shape[:2]
    s = max(PW / w, PH / h)
    img = cv2.resize(bg_rgb, (int(w * s + 1), int(h * s + 1)), interpolation=cv2.INTER_LANCZOS4)
    fx = float(bgp.get("focus_x", 0.5))
    x = int((img.shape[1] - PW) * fx)
    y = int((img.shape[0] - PH) * 0.5)
    img = img[y:y + PH, x:x + PW].astype(np.float32) / 255.0
    blur = float(bgp.get("blur", 8)) * (H / 1080)
    if blur > 0:  # lens bokeh-ish: blur in linear light so practicals bloom like a real lens
        lin = img ** 2.2
        lin = cv2.GaussianBlur(lin, (0, 0), blur)
        img = lin ** (1 / 2.2)
    img = img * float(bgp.get("exposure", 0.8)) * hex2rgb(bgp.get("tint", "#FFFFFF"))
    sat = float(bgp.get("saturation", 0.9))
    g = img.mean(2, keepdims=True)
    img = g + (img - g) * sat
    return np.clip(img, 0, 1).astype(np.float32)


def window_pattern(grid: Grid, lp: dict) -> np.ndarray:
    """Gobo of a window: a framed patch of light split into panes, thrown on the wall at an angle."""
    ang = math.radians(float(lp.get("angle", 20)))
    scale = float(lp.get("scale", 1.0))
    cols = max(1, int(round(float(lp.get("bars", 3)))))
    rows = max(1, int(round(float(lp.get("rows", 2)))))
    bw = float(lp.get("bar_width", 0.05))
    u = (grid.u - float(lp.get("x", 0.6))) * grid.W / grid.H
    v = grid.v - float(lp.get("y", 0.38))
    ru = u * math.cos(ang) - v * math.sin(ang)
    rv = u * math.sin(ang) + v * math.cos(ang)
    ru = ru + rv * 0.35  # light comes from the side and above: skew the frame
    hw, hh = 0.36 * scale, 0.5 * scale
    inside = (np.abs(ru) < hw) & (np.abs(rv) < hh)
    pu = (ru / (2 * hw) + 0.5) * cols
    pv = (rv / (2 * hh) + 0.5) * rows
    fu, fv = pu - np.floor(pu), pv - np.floor(pv)
    pane = (fu > bw * cols / 2) & (fu < 1 - bw * cols / 2) & (fv > bw * rows / 2) & (fv < 1 - bw * rows / 2)
    pat = (inside & pane).astype(np.float32)
    soft = 2 + float(lp.get("softness", 0.35)) * 14 + float(lp.get("blur", 0))
    return _blur(pat, soft * grid.k, down=2)


def spot_pattern(grid: Grid, lp: dict) -> np.ndarray:
    x, y = float(lp.get("x", 0.5)), float(lp.get("y", 0.35))
    r = float(lp.get("radius", 0.4))
    soft = 0.15 + float(lp.get("softness", 0.6)) * 0.85
    du = (grid.u - x) * grid.W / grid.H
    dv = (grid.v - y) * 0.75
    d = np.sqrt(du * du + dv * dv) / r
    return np.clip(1 - (d - (1 - soft)) / soft, 0, 1) ** 2


def light_background(bg: np.ndarray, grid: Grid, p: dict, cache: dict) -> np.ndarray:
    """Static lights on the set (computed once per render)."""
    out = bg.copy()
    sp = p.get("spot", {})
    if sp.get("intensity", 0) > 0:
        if "spot" not in cache:
            cache["spot"] = spot_pattern(grid, sp)
        pat = cache["spot"][..., None] * float(sp.get("opacity", 1))
        out = out * (1 - pat * 0.35) + out * pat * (0.65 + 1.6 * sp["intensity"]) * hex2rgb(sp.get("color", "#FFFFFF")) \
            + pat * 0.06 * sp["intensity"] * hex2rgb(sp.get("color", "#FFFFFF"))
    wp = p.get("window", {})
    if wp.get("intensity", 0) > 0:
        if "window" not in cache:
            cache["window"] = window_pattern(grid, wp)
        pat = cache["window"][..., None] * float(wp.get("opacity", 1))
        col = hex2rgb(wp.get("color", "#FFE2B8"))
        out = out * (1 - 0.45 * float(wp.get("intensity"))) + out * pat * 2.2 * wp["intensity"] * col + pat * 0.05 * col
    hz = p.get("haze", {})
    if hz.get("intensity", 0) > 0:
        if "haze" not in cache:
            src = cache.get("window", cache.get("spot"))
            base = spot_pattern(grid, {"x": hz.get("x", 0.5), "y": hz.get("y", 0.2), "radius": 0.8, "softness": 1})
            if src is not None:
                base = np.maximum(base * 0.6, _blur(src, 60 * grid.k))
            cache["haze"] = base
        out = out + cache["haze"][..., None] * float(hz["intensity"]) * 0.25 * hex2rgb(hz.get("color", "#FFFFFF"))
    return np.clip(out, 0, 1.5)


# ---------------------------------------------------------------- the person
def pseudo_normals(alpha: np.ndarray, box, k: float):
    """Round-body normals from the matte (computed at 1/4 size)."""
    h, w = alpha.shape
    d = 4
    small = cv2.resize(alpha, (w // d, h // d), interpolation=cv2.INTER_AREA)
    core = (small > 0.5).astype(np.uint8)
    dist = cv2.distanceTransform(core, cv2.DIST_L2, 5)
    bw = max(8.0, (box[2] - box[0]) / d)
    hmap = np.sqrt(np.clip(dist / (0.18 * bw), 0, 1))
    hmap = cv2.GaussianBlur(hmap, (0, 0), max(1.0, bw * 0.03))
    gy, gx = np.gradient(hmap)
    nx, ny = -gx * bw * 0.35, -gy * bw * 0.35
    nz = np.ones_like(nx)
    n = np.sqrt(nx * nx + ny * ny + nz * nz)
    up = lambda a: cv2.resize(a, (w, h), interpolation=cv2.INTER_LINEAR)
    return up(nx / n), up(ny / n), up(nz / n)


_HALF: dict = {}


def light_subject(fg, alpha, box, face_mask, grid: Grid, p: dict, cache: dict | None = None):
    """Light maps are smooth, so they are computed at half size and scaled up (4x faster).
    Returns (lit_fg, rim_add, spill)."""
    W2, H2 = grid.W // 2, grid.H // 2
    key = (W2, H2)
    if key not in _HALF:
        _HALF[key] = Grid(W2, H2)
    g2 = _HALF[key]
    g2.k = grid.k / 2
    a2 = cv2.resize(alpha, (W2, H2), interpolation=cv2.INTER_AREA)
    f2 = cv2.resize(face_mask, (W2, H2), interpolation=cv2.INTER_AREA) if face_mask is not None else None
    b2 = [v / 2 for v in box]
    lm, rim_add, spill = _light_maps(a2, b2, f2, g2, p)
    up = lambda m: cv2.resize(m, (grid.W, grid.H), interpolation=cv2.INTER_LINEAR) if m is not None else None
    return fg * up(lm), up(rim_add), up(spill)


def _light_maps(alpha: np.ndarray, box, face_mask: np.ndarray, grid: Grid, p: dict):
    nx, ny, nz = pseudo_normals(alpha, box, grid.k)
    x0, y0, x1, y1 = box
    cx, bw = (x0 + x1) / 2, max(1, x1 - x0)
    key = p.get("key", {})
    fill = p.get("fill", {})
    kdx, kdy = _dir(float(key.get("angle", 30)))
    elev = 0.35 + 0.6 * float(key.get("softness", 0.5))
    lam = np.clip(nx * kdx + ny * kdy + nz * elev, 0, None) / math.sqrt(kdx * kdx + kdy * kdy + elev * elev)
    plane = np.clip(0.5 + kdx * (grid.u * grid.W - cx) / bw * 1.4, 0, 1)
    split = float(key.get("split", 0.35))
    L = lam * (1 - split) + plane * split
    soft = float(key.get("softness", 0.5))
    L = L * (1 - soft * 0.5) + 0.5 * soft * 0.5
    ki, fi = float(key.get("intensity", 0.5)), float(fill.get("intensity", 0.25))
    kc, fc = hex2rgb(key.get("color", "#FFFFFF")), hex2rgb(fill.get("color", "#FFFFFF"))
    amb = float(p.get("ambient", 0.55))
    lm = amb + ki * L[..., None] * kc * 1.1 + fi * (1 - L[..., None]) * fc * 0.8
    # keep overall exposure of the person: normalise by the light map's average on the body
    wsum = alpha.sum() + 1e-3
    mean = (lm * alpha[..., None]).reshape(-1, 3).sum(0) / wsum
    target = float(p.get("subject_exposure", 1.0))
    lm = lm / mean.mean() * target
    # protect the face: limit level change and colour cast
    fp = float(p.get("face_protect", 0.6))
    if fp > 0 and face_mask is not None:
        lg = lm.mean(2, keepdims=True)
        lm_neutral = np.clip(lg, 0.8, 1.2)
        fmask = (face_mask * fp)[..., None]
        lm = lm * (1 - fmask) + (lm * 0.35 + lm_neutral * 0.65) * fmask

    # rim light: thin band just inside the silhouette, from the rim's direction
    rim = p.get("rim", {})
    rim_add = None
    spill = None
    ri = float(rim.get("intensity", 0))
    if ri > 0:
        wpx = (3 + 14 * float(rim.get("width", 0.4))) * grid.k
        inner = _blur(alpha, wpx, down=2)
        band = np.clip(alpha - inner, 0, 1) * 2.2
        rdx, rdy = _dir(float(rim.get("angle", 150)))
        facing = np.clip(nx * rdx + ny * rdy + 0.05, 0, 1) ** 1.5
        both = float(rim.get("both_sides", 0))
        if both > 0:
            facing = np.maximum(facing, both * np.clip(-nx * rdx - ny * rdy + 0.05, 0, 1) ** 1.5)
        top_fade = np.clip(1.15 - grid.v / max(0.2, (y1 / grid.H)), 0.25, 1)  # rims die toward the floor
        band = band * facing * top_fade
        if face_mask is not None:
            band = band * (1 - 0.85 * face_mask)  # no glowing outline around the face
        band = _blur(band, float(rim.get("blur", 1.5)) * grid.k, down=1) * float(rim.get("opacity", 1))
        col = hex2rgb(rim.get("color", "#FFFFFF"))
        rim_add = band[..., None] * col * ri * 2.2
        # light spilling past the edge onto the set (hair glow)
        spill = _blur(band, 14 * grid.k)[..., None] * col * ri * 0.3
    return lm.astype(np.float32), rim_add, spill


def face_ellipse(grid: Grid, fbox) -> np.ndarray | None:
    if fbox is None:
        return None
    x0, y0, x1, y1 = fbox
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    rx, ry = max(4, (x1 - x0) * 0.62), max(4, (y1 - y0) * 0.8)
    d = ((grid.u * grid.W - cx) / rx) ** 2 + ((grid.v * grid.H - cy) / ry) ** 2
    return np.clip(1.6 - d, 0, 1).astype(np.float32)


def shadow_on_set(bgl: np.ndarray, alpha: np.ndarray, box, grid: Grid, p: dict, floor_y: float | None):
    sh = p.get("shadow", {})
    typ, it = sh.get("type", "soft"), float(sh.get("intensity", 0.5))
    if typ == "none" or it <= 0:
        return bgl
    kdx, kdy = _dir(float(p.get("key", {}).get("angle", 30)))
    x0, y0, x1, y1 = box
    bh = max(1, y1 - y0)
    blur = (6 + 40 * float(sh.get("softness", 0.6))) * grid.k + float(sh.get("blur", 0)) * grid.k
    M = None
    if typ in ("soft", "window"):
        off = float(sh.get("distance", 0.05)) * grid.W
        M = np.float32([[1, 0, -kdx * off], [0, 1, -kdy * off * 0.3 + 0.01 * grid.H]])
        sil = cv2.warpAffine(alpha, M, (grid.W, grid.H))
        shade = _blur(sil, blur)
    elif typ in ("cast", "contact"):
        fy = min(grid.H - 1, y1)
        if typ == "cast":
            # silhouette laid on the floor away from the key light
            M = np.float32([[1, -kdx * 1.1, kdx * 1.1 * fy], [0, 0.28, fy * 0.72]])
            sil = cv2.warpAffine(alpha, M, (grid.W, grid.H))
            shade = _blur(sil, blur * 0.7) * 0.8
        else:
            shade = np.zeros_like(alpha)
        # contact: dark ellipse right under the feet
        cx, w = (x0 + x1) / 2, (x1 - x0)
        d = ((grid.u * grid.W - cx) / (w * 0.55)) ** 2 + ((grid.v * grid.H - fy) / (bh * 0.03 + 6)) ** 2
        shade = np.maximum(shade, np.clip(1 - d, 0, 1) ** 1.5)
    else:
        return bgl
    shade = np.clip(shade * it, 0, 0.92)[..., None]
    return bgl * (1 - shade)


# ---------------------------------------------------------------- grade
def grade(img: np.ndarray, grid: Grid, p: dict, frame_idx: int, cache: dict) -> np.ndarray:
    g = p.get("grade", {})
    x = np.clip(img, 0, None)
    # bloom / halation: highlights glow, slightly warm like film
    bl = float(g.get("bloom", 0.15))
    if bl > 0:
        hi = np.clip(x - 0.72, 0, None)
        glow = _blur(hi, 18 * grid.k)
        x = x + glow * bl * 2.0 * hex2rgb(g.get("bloom_color", "#FFD2A8"))
    # white balance + exposure + filmic contrast + black lift: one lookup table per channel
    if "lut" not in cache:
        t, tn = float(g.get("temperature", 0)), float(g.get("tint", 0))
        wb = np.array([1 + 0.12 * t, 1 - 0.05 * tn, 1 - 0.12 * t], np.float32) * float(g.get("exposure", 1.0))
        c, pivot = float(g.get("contrast", 1.1)), 0.42
        lift = float(g.get("black_lift", 0.02))
        xs = np.linspace(0, 2, 4096, dtype=np.float32)
        luts = []
        for ch in range(3):
            v = xs * wb[ch]
            v = np.where(v < pivot, pivot * (np.maximum(v, 0) / pivot) ** c,
                         1 - (1 - pivot) * np.exp(-(v - pivot) * c / (1 - pivot)))
            luts.append((lift + v * (1 - lift)).astype(np.float32))
        cache["lut"] = luts
    idx = np.clip(x * 2047.5, 0, 4095).astype(np.uint16)
    x = np.stack([cache["lut"][ch][idx[..., ch]] for ch in range(3)], -1)
    # split toning
    lum = (x * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(2, keepdims=True)
    sp = float(g.get("split", 0.25))
    if sp > 0:
        sc, hc = hex2rgb(g.get("shadows", "#203040")), hex2rgb(g.get("highlights", "#FFE0B0"))
        ws = (1 - lum) ** 2 * sp
        wh = lum ** 2 * sp * 0.6
        x = x * (1 - ws) + (x * 0.5 + sc * 0.5) * ws
        x = x * (1 - wh) + x * hc * wh / max(1e-3, hc.mean())
    # saturation
    s = float(g.get("saturation", 0.95))
    lum = (x * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(2, keepdims=True)
    x = lum + (x - lum) * s
    # vignette
    v = float(g.get("vignette", 0.3))
    if v > 0:
        if "vig" not in cache:
            du, dv = (grid.u - 0.5) * 1.1, (grid.v - 0.5)
            cache["vig"] = (1 - v * np.clip((du * du + dv * dv) * 1.6, 0, 1) ** 1.4)[..., None].astype(np.float32)
        x = x * cache["vig"]
    x = np.clip(x, 0, 1)
    # film grain (luma-weighted, different every frame, deterministic)
    gr = float(g.get("grain", 0.025))
    if gr > 0:
        if "grain" not in cache:  # 12 film-grain plates, cycled (no visible repeat at 24-30 fps)
            rng = np.random.default_rng(7)
            cache["grain"] = [cv2.resize(rng.standard_normal((grid.H // 2, grid.W // 2)).astype(np.float32),
                                         (grid.W, grid.H), interpolation=cv2.INTER_LINEAR)[..., None] for _ in range(12)]
        n = cache["grain"][frame_idx % 12]
        x = np.clip(x + n * gr * (0.35 + 0.65 * (1 - np.abs(lum - 0.5) * 2)), 0, 1)
    return x
