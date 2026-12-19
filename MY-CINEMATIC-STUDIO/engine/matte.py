"""Person matting for every frame, stable over time.

Model: Robust Video Matting (MobileNetV3, ONNX, runs on CPU). It is a *video* model:
it carries a memory from frame to frame, which is what keeps the mask from flickering.
On top of it:
  - motion-aware temporal smoothing (still pixels lean on the previous frame, moving ones don't),
  - hole filling of the body core (an arm or the torso never disappears),
  - guided-filter edge refine (hair strands follow the real image),
  - a fallback person segmenter (OpenCV-only) if the model cannot be loaded.
"""
from __future__ import annotations

import urllib.request
from pathlib import Path

import cv2
import numpy as np

RVM_URL = "https://github.com/PeterL1n/RobustVideoMatting/releases/download/v1.0.0/rvm_mobilenetv3_fp32.onnx"


def ensure_model(models_dir: Path) -> Path:
    models_dir.mkdir(parents=True, exist_ok=True)
    p = models_dir / "rvm_mobilenetv3_fp32.onnx"
    if not p.exists() or p.stat().st_size < 1_000_000:
        print("  מוריד את מודל ההפרדה (15 מ\"ב, פעם אחת בלבד)...")
        urllib.request.urlretrieve(RVM_URL, p)
    return p


def auto_downsample(w: int, h: int) -> float:
    # RVM guidance: the internal "coarse" pass should see ~ 256-512 px
    long = max(w, h)
    return float(np.clip(512 / long, 0.125, 1.0))


class Matter:
    def __init__(self, models_dir: Path, w: int, h: int, smooth: float = 0.6, refine: bool = True):
        import onnxruntime as ort
        so = ort.SessionOptions()
        so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
        model = str(ensure_model(models_dir))
        try:
            self.sess = ort.InferenceSession(model, so, providers=_providers(ort))
            self.sess.run(None, {"src": np.zeros((1, 3, 64, 64), np.float32),
                                 **{f"r{k}i": np.zeros((1, 1, 1, 1), np.float32) for k in range(1, 5)},
                                 "downsample_ratio": np.array([1.0], np.float32)})
        except Exception:  # Apple acceleration can refuse this model: the CPU always works
            self.sess = ort.InferenceSession(model, so, providers=["CPUExecutionProvider"])
        self.rec = [np.zeros((1, 1, 1, 1), np.float32)] * 4
        self.dsr = np.array([auto_downsample(w, h)], np.float32)
        self.smooth = float(np.clip(smooth, 0, 0.95))
        self.refine = refine
        self.prev_a = None
        self.prev_gray = None

    def __call__(self, rgb: np.ndarray) -> np.ndarray:
        """rgb uint8 HxWx3 -> alpha float32 HxW in [0,1]"""
        src = (rgb.astype(np.float32) / 255.0).transpose(2, 0, 1)[None]
        fgr, pha, *self.rec = self.sess.run(None, {
            "src": src, "r1i": self.rec[0], "r2i": self.rec[1], "r3i": self.rec[2], "r4i": self.rec[3],
            "downsample_ratio": self.dsr})
        a = pha[0, 0]
        a = self._fill_core(a)
        if self.refine:
            a = _guided_refine(rgb, a)
        a = self._temporal(rgb, a)
        return np.clip(a, 0, 1)

    def _temporal(self, rgb, a):
        g = cv2.cvtColor(cv2.resize(rgb, (rgb.shape[1] // 4, rgb.shape[0] // 4)), cv2.COLOR_RGB2GRAY).astype(np.float32)
        if self.prev_a is None or self.smooth <= 0:
            self.prev_a, self.prev_gray = a, g
            return a
        motion = cv2.GaussianBlur(np.abs(g - self.prev_gray), (0, 0), 2) / 255.0
        motion = cv2.resize(motion, (a.shape[1], a.shape[0]))
        # still pixel -> weight `smooth` on the past; moving pixel (>6% change) -> no blend
        keep = self.smooth * np.clip(1.0 - motion / 0.06, 0, 1)
        out = a * (1 - keep) + self.prev_a * keep
        self.prev_a, self.prev_gray = out, g
        return out

    @staticmethod
    def _fill_core(a):
        core = (a > 0.5).astype(np.uint8)
        if core.sum() < 50:
            return a
        n, lab, stats, _ = cv2.connectedComponentsWithStats(core, 8)
        if n > 2:  # keep the person + any big part (hand away from body); drop specks
            areas = stats[1:, cv2.CC_STAT_AREA]
            big = areas.max()
            for i, ar in enumerate(areas, start=1):
                if ar < big * 0.004:
                    a = np.where(lab == i, 0, a)
            core = (a > 0.5).astype(np.uint8)
        # fill small holes fully enclosed by the body (a dropout in the shirt);
        # large enclosed gaps (hand on hip) are real background and stay open
        inv = (1 - core).astype(np.uint8)
        n, lab, stats, _ = cv2.connectedComponentsWithStats(inv, 4)
        h, w = core.shape
        body = core.sum()
        for i in range(1, n):
            x, y, bw, bh, ar = stats[i]
            touches = x == 0 or y == 0 or x + bw >= w or y + bh >= h
            if not touches and ar < body * 0.015:
                a = np.where(lab == i, np.maximum(a, 1.0), a)
        return a


def _providers(ort):
    av = ort.get_available_providers()
    pref = [p for p in ("CoreMLExecutionProvider", "CPUExecutionProvider") if p in av]
    return pref or av


def _guided_refine(rgb, a, r=None, eps=1e-4):
    """Edge-aware alpha refine limited to the boundary band."""
    h, w = a.shape
    r = r or max(2, int(round(min(h, w) / 360)))
    guide = rgb.astype(np.float32) / 255.0
    try:
        ref = cv2.ximgproc.guidedFilter(guide, a.astype(np.float32), r, eps)
    except AttributeError:
        return a
    band = ((a > 0.02) & (a < 0.98)).astype(np.float32)
    band = cv2.dilate(band, np.ones((3, 3), np.uint8))
    return np.clip(a * (1 - band) + ref * band, 0, 1)


class FallbackMatter:
    """Used only if the matting model can't run. Lower quality; QC will say so."""

    def __init__(self, *_, **__):
        self.bs = None

    def __call__(self, rgb):
        h, w = rgb.shape[:2]
        mask = np.zeros((h, w), np.uint8)
        rect = (int(w * 0.08), int(h * 0.04), int(w * 0.84), int(h * 0.95))
        bgd, fgd = np.zeros((1, 65), np.float64), np.zeros((1, 65), np.float64)
        small = cv2.resize(rgb, (w // 2, h // 2))
        m = np.zeros(small.shape[:2], np.uint8)
        r2 = tuple(v // 2 for v in rect)
        cv2.grabCut(cv2.cvtColor(small, cv2.COLOR_RGB2BGR), m, r2, bgd, fgd, 2, cv2.GC_INIT_WITH_RECT)
        m = np.where((m == 1) | (m == 3), 1.0, 0.0).astype(np.float32)
        return cv2.GaussianBlur(cv2.resize(m, (w, h)), (0, 0), 2)


def estimate_foreground(rgb: np.ndarray, a: np.ndarray, r: int = 45) -> np.ndarray:
    """Blur-fusion foreground estimation (Forte & Pitie 2021, two passes).

    Removes the old background colour that is mixed into semi-transparent edge
    pixels (hair). That mixed colour is what shows up as a halo on a new background.
    """
    img = rgb.astype(np.float32) / 255.0
    A = a[..., None].astype(np.float32)
    F, B = img.copy(), img.copy()
    for rad in (r, max(3, r // 15)):
        F, B = _blur_fusion(img, F, B, A, rad)
    # only touch the soft edge; keep the solid body pixels exactly as filmed
    solid = (a > 0.985)[..., None]
    return np.where(solid, img, np.clip(F, 0, 1))


def _blur_fusion(img, F, B, A, r):
    k = (r, r)
    blurred_a = cv2.blur(A[..., 0], k)[..., None]
    blurred_fa = cv2.blur((F * A), k)
    blurred_f = blurred_fa / (blurred_a + 1e-5)
    blurred_b1a = cv2.blur(B * (1 - A), k)
    blurred_b = blurred_b1a / ((1 - blurred_a) + 1e-5)
    F = blurred_f + A * (img - A * blurred_f - (1 - A) * blurred_b)
    return np.clip(F, 0, 1), np.clip(blurred_b, 0, 1)
