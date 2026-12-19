"""Core rules that must never break. Run: python3 -m pytest MY-CINEMATIC-STUDIO/tests -q"""
import sys
from pathlib import Path

import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from engine import layout, look, pipeline  # noqa: E402
from engine.matte import Matter, estimate_foreground  # noqa: E402


def _inside(lay, box, W, H, touches):
    x0, y0, x1, y1 = lay.map_box(box)
    ok = True
    if not touches["left"]:
        ok &= x0 >= -0.5
    if not touches["right"]:
        ok &= x1 <= W + 0.5
    if not touches["top"]:
        ok &= y0 >= -0.5
    if not touches["bottom"]:
        ok &= y1 <= H + 0.5
    return ok


def test_full_body_never_cropped_any_aspect():
    box = (300, 80, 700, 1000)  # 1080x1080 source, person not touching any edge
    t = dict(left=False, right=False, top=False, bottom=False)
    for a in ("9:16", "16:9", "1:1", "4:5"):
        lay = layout.compute(1080, 1080, box, t, a)
        assert _inside(lay, box, lay.canvas_w, lay.canvas_h, t), a
        assert not any(lay.feather.values())


def test_waist_up_is_anchored_to_bottom():
    box = (500, 200, 1400, 1080)  # 16:9 source, cut by the bottom edge
    t = dict(left=False, right=False, top=False, bottom=True)
    lay = layout.compute(1920, 1080, box, t, "9:16")
    x0, y0, x1, y1 = lay.map_box(box)
    assert abs(y1 - lay.canvas_h) < 1          # camera cut lands on the canvas edge
    assert y0 > 0 and x0 >= 0 and x1 <= lay.canvas_w  # head and arms whole


def test_tight_shot_into_wide_canvas_fades_floating_cuts():
    box = (0, 40, 512, 512)
    t = dict(left=True, right=True, top=False, bottom=True)
    lay = layout.compute(512, 512, box, t, "16:9")
    x0, y0, x1, y1 = lay.map_box(box)
    assert y0 >= 0                              # head never cut to fill the width
    assert lay.feather["left"] and lay.feather["right"]


def test_all_presets_load_and_have_brief_parameters():
    ps = pipeline.list_presets()
    assert len(ps) == 10
    for p in ps:
        for light in ("key", "fill", "rim", "spot", "window", "haze"):
            for k in ("color", "intensity", "x", "y", "angle", "softness", "blur", "opacity"):
                assert k in p[light], (p["id"], light, k)


def test_overrides():
    p = pipeline.load_preset("warm-podcast")
    q = pipeline.apply_overrides(p, {"light_intensity": 0, "light_color": "#112233", "shadow_type": "none",
                                     "rim.color": "#FFFFFF"})
    assert q["key"]["intensity"] == 0 and q["key"]["color"] == "#112233"
    assert q["shadow"]["type"] == "none" and q["rim"]["color"] == "#FFFFFF"
    assert p["key"]["intensity"] > 0  # original preset untouched


def test_despill_removes_green_from_edges():
    F = np.zeros((20, 20, 3), np.float32)
    F[...] = (0.3, 0.6, 0.3)  # green-contaminated edge colour
    a = np.full((20, 20), 0.5, np.float32)
    G = pipeline.despill(F, a, [0.25, 0.6, 0.35])
    assert (G[..., 1] <= G[..., [0, 2]].max(-1) + 1e-5).all()


def test_foreground_estimation_keeps_solid_body_exact():
    rng = np.random.default_rng(0)
    img = (rng.random((40, 40, 3)) * 255).astype(np.uint8)
    a = np.zeros((40, 40), np.float32)
    a[10:30, 10:30] = 1
    F = estimate_foreground(img, a)
    assert np.allclose(F[15:25, 15:25], img[15:25, 15:25] / 255.0, atol=1e-6)


def test_matte_finds_a_person_shape(tmp_path):
    # synthetic: no model download in CI unless present
    models = Path(__file__).resolve().parent.parent / "ASSETS" / "models"
    if not (models / "rvm_mobilenetv3_fp32.onnx").exists():
        return
    m = Matter(models, 64, 64)
    a = m(np.zeros((64, 64, 3), np.uint8))
    assert a.shape == (64, 64) and 0 <= a.min() and a.max() <= 1


def test_grade_is_deterministic_and_in_range():
    g = look.Grid(64, 36)
    p = pipeline.load_preset("luxury-studio")
    img = np.random.default_rng(1).random((36, 64, 3)).astype(np.float32)
    o1 = look.grade(img, g, p, 3, {})
    o2 = look.grade(img, g, p, 3, {})
    assert np.array_equal(o1, o2) and o1.min() >= 0 and o1.max() <= 1
