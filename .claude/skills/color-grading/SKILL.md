---
name: color-grading
description: Color grading for David's photos and videos — the barber-brand sepia/black-and-white editorial look, cinematic grades, matching shots, LUTs and skin tones. Use when grading footage, matching photos from different sources, or when a video looks flat, plastic or "AI".
---
# Color grading
Pick ONE grade per piece and apply it to every shot (mismatched shots read as cheap).

| Look | Remotion (CSS) | FFmpeg |
|---|---|---|
| Brand sepia (default for barber) | `sepia(.45) saturate(.75) contrast(1.12) brightness(.92)` | `colorchannelmixer=.393:.769:.189:0:.349:.686:.168:0:.272:.534:.131,eq=contrast=1.1:saturation=.8` blended 45% |
| Black & white editorial | `grayscale(1) contrast(1.2) brightness(.95)` | `hue=s=0,eq=contrast=1.2` |
| Cinematic teal-orange (subtle) | `saturate(.85) contrast(1.15) hue-rotate(-4deg)` | `colorbalance=rs=.05:bs=-.05:rh=-.03:bh=.04,eq=contrast=1.12` |
| Warm natural | `sepia(.2) saturate(1.05) contrast(1.08)` | `colortemperature=temperature=5200` |
Always add the "real camera" finish: vignette (radial to 60% black at edges) + film grain at 10–15% overlay (`Finish` component in the reel template, or `noise=alls=8:allf=t` in FFmpeg).
Skin: keep faces out of the orange/green extremes; if a face looks plastic, lower saturation, add grain, never more sharpening.
Matching: grade the hero shot first, then match others by exposure (YAVG ≈ 100–120) and contrast (`vtool.py cover` prints per-frame stats via `signalstats`).
LUT: `ffmpeg -vf lut3d=file.cube`; `taste-distillation` (skill library) measures a LUT from reference videos.
