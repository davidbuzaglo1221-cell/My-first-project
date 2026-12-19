"""Where the person sits on the new canvas.  Rule: FIT, never crop.

The person's full extent over the WHOLE clip (union of every frame) must stay inside
the canvas with safe margins. The only edges allowed to touch the canvas edge are the
edges the original camera already cut (e.g. a waist-up shot is cut at the bottom) -
those are anchored to the canvas edge so the cut looks natural.
"""
from __future__ import annotations

from dataclasses import dataclass, asdict

ASPECTS = {"9:16": (1080, 1920), "16:9": (1920, 1080), "1:1": (1080, 1080), "4:5": (1080, 1350)}


@dataclass
class Layout:
    canvas_w: int
    canvas_h: int
    scale: float
    ox: float
    oy: float
    touches: dict          # which source edges the person is cut by
    feather: dict          # cut edges that do NOT land on the canvas edge -> soft fade
    upscale_warning: bool

    def to_dict(self):
        return asdict(self)

    def map_box(self, box):
        x0, y0, x1, y1 = box
        s = self.scale
        return (x0 * s + self.ox, y0 * s + self.oy, x1 * s + self.ox, y1 * s + self.oy)


def canvas_size(aspect: str, src_w: int, src_h: int) -> tuple[int, int]:
    if aspect in ASPECTS:
        return ASPECTS[aspect]
    # "source": keep the original aspect, 1080 on the short side
    if src_w >= src_h:
        return int(round(1080 * src_w / src_h / 2)) * 2, 1080
    return 1080, int(round(1080 * src_h / src_w / 2)) * 2


def compute(src_w: int, src_h: int, union_box, touches: dict, aspect: str, subject_scale: float = 1.0,
            margin: float = 0.06, max_upscale: float = 3.0) -> Layout:
    W, H = canvas_size(aspect, src_w, src_h)
    x0, y0, x1, y1 = union_box
    bw, bh = max(1.0, x1 - x0), max(1.0, y1 - y0)
    mx, mt, mb = margin * W, 0.07 * H, 0.07 * H
    L, R, T, B = (touches.get(k, False) for k in ("left", "right", "top", "bottom"))

    # available box for the person
    top_room = 0 if T else mt
    bot_room = 0 if B else mb
    left_room = 0 if L else mx
    right_room = 0 if R else mx
    s_w = (W - left_room - right_room) / bw
    s_h = (H - top_room - bot_room) / bh
    s = min(s_w, s_h)

    # a person cut on both sides (tight shot): the source width should fill the canvas
    if L and R:
        s_full = W / src_w
        if (y1 - y0) * s_full <= H - top_room - bot_room + 1:
            s = s_full
    s = min(s, max_upscale) * max(0.3, min(1.0, subject_scale))

    # horizontal placement
    if L and R and abs(s - W / src_w) < 1e-6:
        ox = 0.0
    elif L and not R:
        ox = 0.0                      # camera's left edge on the canvas's left edge
    elif R and not L:
        ox = W - src_w * s
    else:
        ox = W / 2 - (x0 + x1) / 2 * s
    # vertical placement
    if B:
        oy = H - y1 * s
    elif T:
        oy = -y0 * s
    else:
        oy = H - bot_room - 0.01 * H - y1 * s  # feet near the floor line
    # clamp so nothing that wasn't cut by the camera leaves the canvas
    if not L:
        ox = max(ox, left_room - x0 * s)
    if not R:
        ox = min(ox, W - right_room - x1 * s)
    if not T:
        oy = max(oy, top_room - y0 * s)

    # which camera-cut edges are now floating inside the canvas -> fade them softly
    eps = 2.0
    feather = {
        "left": L and (x0 * s + ox) > eps,
        "right": R and (x1 * s + ox) < W - eps,
        "top": T and (y0 * s + oy) > eps,
        "bottom": B and (y1 * s + oy) < H - eps,
    }
    return Layout(W, H, float(s), float(ox), float(oy), dict(left=L, right=R, top=T, bottom=B),
                  feather, upscale_warning=s > 1.6)
