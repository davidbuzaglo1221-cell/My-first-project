"""Background library: BACKGROUNDS/library.json + any image David drops into BACKGROUNDS/."""
from __future__ import annotations

import json
from pathlib import Path

import cv2
import numpy as np

IMG_EXT = {".jpg", ".jpeg", ".png", ".webp", ".heic", ".tif", ".tiff"}


def load_library(root: Path) -> dict:
    lib_path = root / "BACKGROUNDS" / "library.json"
    lib = json.loads(lib_path.read_text(encoding="utf-8")) if lib_path.exists() else {"backgrounds": []}
    known = {b.get("file") for b in lib["backgrounds"]}
    # any image dropped into the folder is usable right away, named after the file
    for f in sorted((root / "BACKGROUNDS").iterdir()):
        if f.suffix.lower() in IMG_EXT and f.name not in known:
            lib["backgrounds"].append({"id": f.stem, "name_he": f.stem, "file": f.name, "kind": "photo",
                                       "credit": "של דוד", "added_by_drop": True})
    return lib


def get(root: Path, bg_id: str) -> tuple[dict, np.ndarray]:
    lib = load_library(root)
    for b in lib["backgrounds"]:
        if b["id"] == bg_id:
            p = root / "BACKGROUNDS" / b["file"]
            img = cv2.imread(str(p), cv2.IMREAD_COLOR)
            if img is None:
                raise FileNotFoundError(p)
            return b, cv2.cvtColor(img, cv2.COLOR_BGR2RGB)
    ids = ", ".join(b["id"] for b in lib["backgrounds"])
    raise KeyError(f"רקע לא נמצא: {bg_id}. קיימים: {ids}")


# ------------------------------------------------------------ generated sets
def _noise(h, w, seed, scale):
    rng = np.random.default_rng(seed)
    n = rng.standard_normal((max(2, h // scale), max(2, w // scale))).astype(np.float32)
    return cv2.resize(n, (w, h), interpolation=cv2.INTER_CUBIC)


def gen_studio_modern(size=2400) -> np.ndarray:
    """Seamless paper sweep in a dark studio: wall, soft curve into the floor, one light pool."""
    H = W = size
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = xs / W, ys / H
    horizon = 0.68
    wall = np.array([0.105, 0.1, 0.095], np.float32)
    floor = np.array([0.075, 0.07, 0.066], np.float32)
    t = np.clip((v - horizon + 0.06) / 0.12, 0, 1)[..., None]
    t = t * t * (3 - 2 * t)
    img = wall * (1 - t) + floor * t
    pool = np.exp(-(((u - 0.5) / 0.38) ** 2 + ((v - 0.42) / 0.42) ** 2))[..., None]
    img = img * (0.45 + 1.25 * pool)
    fl = np.exp(-(((u - 0.5) / 0.3) ** 2 + ((v - 0.86) / 0.08) ** 2))[..., None]
    img = img + fl * np.array([0.05, 0.045, 0.04], np.float32)
    tex = _noise(H, W, 7, 3) * 0.006 + _noise(H, W, 8, 40) * 0.01
    img = img + tex[..., None]
    return (np.clip(img, 0, 1) * 255).astype(np.uint8)


def gen_dark_minimal(size=2400) -> np.ndarray:
    """Deep charcoal plaster wall, warm falloff behind the head, nothing else."""
    H = W = size
    ys, xs = np.mgrid[0:H, 0:W].astype(np.float32)
    u, v = xs / W, ys / H
    base = np.array([0.045, 0.044, 0.046], np.float32)
    glow = np.exp(-(((u - 0.5) / 0.32) ** 2 + ((v - 0.38) / 0.36) ** 2))[..., None]
    img = base * (0.6 + 1.6 * glow) + glow * np.array([0.03, 0.022, 0.014], np.float32)
    plaster = _noise(H, W, 3, 6) * 0.008 + _noise(H, W, 4, 90) * 0.014
    img = img * (1 + plaster[..., None] * 6)
    return (np.clip(img, 0, 1) * 255).astype(np.uint8)


GENERATORS = {"studio-modern": gen_studio_modern, "dark-minimal": gen_dark_minimal}


def build_generated(root: Path):
    for name, fn in GENERATORS.items():
        p = root / "BACKGROUNDS" / f"{name}.png"
        if not p.exists():
            cv2.imwrite(str(p), cv2.cvtColor(fn(), cv2.COLOR_RGB2BGR))
