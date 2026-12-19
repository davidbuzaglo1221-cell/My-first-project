"""Quality control. Every number here is measured on the actual render, nothing is assumed.

Checks (brief, part 8):
  body_cut     - the person never leaves the canvas except where the camera already cut them
  flicker      - matte jumps that the picture itself doesn't explain; brightness pumping
  halo         - old background colour left in the hair/edge pixels
  face         - lighting changed the face level/colour within natural limits, no clipping
  covered      - nothing of the set is drawn over the person
  sync         - audio and video durations + audio envelope cross-correlation vs the source
"""
from __future__ import annotations

import subprocess

import cv2
import numpy as np

from . import media

HE = {
    "body_cut": "הגוף לא נחתך",
    "flicker": "אין הבהובים במסכה",
    "luma_flicker": "אין קפיצות בהירות",
    "halo": "אין הילה סביב השיער",
    "face": "התאורה טבעית על הפנים",
    "covered": "הרקע לא מכסה את הדמות",
    "sync": "סנכרון קול ותמונה",
    "resolution": "חדות (הגדלה מהמקור)",
}


class Collector:
    def __init__(self, W, H, lay, n):
        self.W, self.H, self.lay, self.n = W, H, lay, n
        self.cut_frames = []
        self.luma = {}
        self.face = []
        self.halo = []
        self.cover = []
        self.k = max(1, n // 24)  # heavy checks on ~24 evenly spread frames

    def add(self, i, ac, lit, comp, out, Fc, src_rgb, a_src, fmask, box_c, M, bgs):
        W, H, lay = self.W, self.H, self.lay
        # body cut: subject pixels on a canvas border that is not a camera-cut edge
        e = 2
        borders = {"left": ac[:, :e], "right": ac[:, -e:], "top": ac[:e, :], "bottom": ac[-e:, :]}
        for side, strip in borders.items():
            allowed = lay.touches.get(side) and not lay.feather.get(side)
            if not allowed and (strip > 0.5).mean() > 0.002:
                self.cut_frames.append((i, side))
        self.luma[i] = float(out[::4, ::4].mean())
        if i % self.k:
            return
        A = ac
        # halo: in the soft edge, is the foreground colour still the OLD background colour?
        band = (A > 0.15) & (A < 0.85)
        if band.sum() > 50:
            src_c = cv2.warpAffine(src_rgb.astype(np.float32) / 255.0, M, (W, H), flags=cv2.INTER_LINEAR,
                                   borderMode=cv2.BORDER_REPLICATE)
            outer = cv2.dilate((A > 0.05).astype(np.uint8), np.ones((15, 15), np.uint8)).astype(bool) & (A < 0.02)
            if outer.sum() > 50:
                old_bg = src_c[outer].mean(0)
                inner = Fc[A > 0.95]
                fg_ref = inner.mean(0) if inner.size else old_bg
                d_bg = np.linalg.norm(Fc[band] - old_bg, axis=1)
                d_fg = np.linalg.norm(Fc[band] - fg_ref, axis=1)
                contaminated = (d_bg < 0.06) & (d_bg < d_fg * 0.5)
                # visible only if old and new backgrounds differ
                new_bg = bgs[outer].mean(0)
                visible = np.linalg.norm(old_bg - new_bg) > 0.08
                self.halo.append(float(contaminated.mean()) if visible else 0.0)
        # face: level and colour shift vs the original face, plus clipping
        if fmask is not None and fmask.sum() > 100:
            fm = (fmask > 0.6) & (A > 0.95)
            if fm.sum() > 100:
                src_c = cv2.warpAffine(src_rgb.astype(np.float32) / 255.0, M, (W, H), flags=cv2.INTER_LINEAR)
                o, s0 = out[fm], src_c[fm]
                lum = lambda x: (x * np.array([0.2126, 0.7152, 0.0722])).sum(1)
                ratio = float(lum(o).mean() / max(1e-3, lum(s0).mean()))
                lab_o = cv2.cvtColor(out.astype(np.float32), cv2.COLOR_RGB2LAB)[fm]
                lab_s = cv2.cvtColor(src_c.astype(np.float32), cv2.COLOR_RGB2LAB)[fm]
                dchroma = float(np.linalg.norm(lab_o[:, 1:].mean(0) - lab_s[:, 1:].mean(0)))
                clip = float((o.max(1) > 0.985).mean())
                self.face.append((ratio, dchroma, clip))
        # covered: inside the solid body the render must come from the person, not the set
        core = A > 0.98
        if core.sum() > 200:
            src_c = cv2.warpAffine(src_rgb.astype(np.float32) / 255.0, M, (W, H), flags=cv2.INTER_LINEAR)
            g1 = cv2.cvtColor(np.clip(comp, 0, 1).astype(np.float32), cv2.COLOR_RGB2GRAY)[core]
            g2 = cv2.cvtColor(src_c, cv2.COLOR_RGB2GRAY)[core]
            g3 = cv2.cvtColor(np.clip(bgs, 0, 1).astype(np.float32), cv2.COLOR_RGB2GRAY)[core]
            c_src = np.corrcoef(g1, g2)[0, 1] if g2.std() > 1e-3 else 1.0
            c_bg = np.corrcoef(g1, g3)[0, 1] if g3.std() > 1e-3 else 0.0
            self.cover.append((float(c_src), float(c_bg)))

    def report(self, st) -> dict:
        frames = st["frames"]
        rep = {}
        n_cut = len({i for i, _ in self.cut_frames})
        rep["body_cut"] = {"ok": n_cut == 0, "frames": n_cut,
                           "sides": sorted({s for _, s in self.cut_frames}),
                           "note": "קצוות שהמצלמה עצמה חתכה מותרים ומעוגנים לקצה המסגרת"}
        # matte flicker: alpha change much larger than picture change
        ad = np.array([f.get("alpha_diff", 0) for f in frames[1:]])
        idf = np.array([f.get("img_diff", 0) for f in frames[1:]])
        if ad.size:
            unexplained = (ad > 0.012) & (ad > idf * 1.5 + 0.004)
            areas = np.array([f["area"] for f in frames])
            jumps = np.abs(np.diff(areas)) / (areas[:-1] + 1e-3)
            spikes = int(((jumps > 0.08) & (idf < 0.02)).sum())
            rep["flicker"] = {"ok": int(unexplained.sum()) <= max(1, len(frames) // 200) and spikes == 0,
                              "unexplained_frames": int(unexplained.sum()), "area_spikes": spikes,
                              "mean_alpha_change": round(float(ad.mean()), 4)}
        else:
            rep["flicker"] = {"ok": True}
        lu = np.array([self.luma[k] for k in sorted(self.luma)])
        if lu.size > 3:
            d2 = np.abs(lu[2:] - 2 * lu[1:-1] + lu[:-2])
            rep["luma_flicker"] = {"ok": float(d2.max()) < 0.02, "max_jump": round(float(d2.max()), 4)}
        if self.halo:
            h = float(np.mean(self.halo))
            rep["halo"] = {"ok": h < 0.12, "contaminated_edge_share": round(h, 3)}
        if self.face:
            r = np.array(self.face)
            rep["face"] = {"ok": bool((r[:, 0] > 0.6).all() and (r[:, 0] < 1.45).all() and r[:, 1].max() < 18
                                      and r[:, 2].max() < 0.04),
                           "level_ratio": [round(float(r[:, 0].min()), 2), round(float(r[:, 0].max()), 2)],
                           "colour_shift_max": round(float(r[:, 1].max()), 1),
                           "clipped_max": round(float(r[:, 2].max()), 3)}
        else:
            rep["face"] = {"ok": True, "note": "לא זוהו פנים לבדיקה"}
        if self.cover:
            c = np.array(self.cover)
            rep["covered"] = {"ok": bool((c[:, 0] > 0.8).all()), "min_corr_to_person": round(float(c[:, 0].min()), 3)}
        rep["resolution"] = {"ok": not self.lay.upscale_warning, "scale": round(self.lay.scale, 2),
                             "note": "המקור הוגדל מעל פי 1.6; צילום ברזולוציה גבוהה יותר ייתן תוצאה חדה יותר"
                             if self.lay.upscale_warning else ""}
        return rep


def check_sync(info: media.VideoInfo, out_path) -> dict:
    o = media.probe(out_path)
    res = {"src_duration": round(info.duration, 3), "out_duration": round(o.duration, 3),
           "dur_diff": round(abs(o.duration - info.duration), 3)}
    ok = res["dur_diff"] <= max(2 / info.fps, 0.1)
    if info.has_audio:
        if not o.has_audio:
            return {"sync": {"ok": False, **res, "note": "הקול חסר בקובץ"}}
        e1, e2 = media.audio_envelope(info.path), media.audio_envelope(str(out_path))
        if e1 is not None and e2 is not None:
            n = min(len(e1), len(e2), 200 * 60)
            a, b = e1[:n] - e1[:n].mean(), e2[:n] - e2[:n].mean()
            best, lag_best = -1, 0
            for lag in range(-20, 21):  # +-100 ms at 200 Hz
                x = a[max(0, lag):n + min(0, lag)]
                y = b[max(0, -lag):n - max(0, lag)]
                c = float((x * y).sum() / (np.linalg.norm(x) * np.linalg.norm(y) + 1e-6))
                if c > best:
                    best, lag_best = c, lag
            res["audio_lag_ms"] = lag_best * 5
            res["audio_match"] = round(best, 3)
            ok = ok and abs(lag_best * 5) <= 20 and best > 0.9
    else:
        res["note"] = "אין קול במקור"
    return {"sync": {"ok": ok, **res}}


def finalize(rep: dict) -> dict:
    rep["passed"] = all(v.get("ok", True) for k, v in rep.items() if isinstance(v, dict) and k != "resolution")
    rep["lines_he"] = [f"{'✓' if v.get('ok', True) else '✗'} {HE.get(k, k)}" for k, v in rep.items()
                       if isinstance(v, dict) and k in HE]
    return rep


def contact_sheet(src, out, dest, n=4):
    """Before/after strip for review: n moments, original on top of the render."""
    try:
        so, oo = media.probe(src), media.probe(out)
        rows = []
        for t in np.linspace(0.1, 0.9, n) * min(so.duration, oo.duration):
            ims = []
            for p, hgt in ((src, 480), (out, 480)):
                raw = subprocess.run([media.FFMPEG, "-v", "error", "-ss", f"{t:.2f}", "-i", str(p), "-frames:v", "1",
                                      "-vf", f"scale=-2:{hgt}", "-f", "image2pipe", "-vcodec", "png", "-"],
                                     capture_output=True).stdout
                im = cv2.imdecode(np.frombuffer(raw, np.uint8), cv2.IMREAD_COLOR)
                if im is not None:
                    ims.append(im)
            if len(ims) == 2:
                rows.append(np.hstack([ims[0], np.zeros((480, 12, 3), np.uint8), ims[1]]))
        if rows:
            wmax = max(r.shape[1] for r in rows)
            rows = [cv2.copyMakeBorder(r, 0, 12, 0, wmax - r.shape[1], cv2.BORDER_CONSTANT) for r in rows]
            cv2.imwrite(str(dest), np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 88])
    except Exception:
        pass
