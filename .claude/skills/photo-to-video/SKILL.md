---
name: photo-to-video
description: Turns David's still photos into cinematic video - a moving camera around the subject (arc, push, pull, vertigo, rise), travelling light, dust and grain - free, local, no approval cards. Use when he sends a photo and wants it animated, "like it was filmed", 360, orbit, cinematic scene, or a video from photos; also decides when a generative engine is needed instead.
---

# Photo to video

Say honestly which of the two it is. Never present camera motion as generated footage.

| He wants | Engine | Limits |
|---|---|---|
| The photo to feel filmed: camera moves around the person, light crosses the face | `scripts/photo3d.py` (local, free, commercial use OK, private: nothing is uploaded) | An arc of a few degrees. No walking, talking, blinking, no back of the head |
| A full 360 orbit, or people who move, or a scene from a prompt | Canva `create-video`, guide `generic`, engine `h3max` (up to 15 s, 9:16, first frame from his photo) | Canva monthly AI limit (used up until 1.1.2027). Each call may show him a card: collect the whole job into ONE call |
| A story with people who walk, ride and talk, free | `scripts/film/` (local: FLUX.2 klein stills + LTX-Video motion), see its README | About 3 hours for a 70 s film; fictional people only; lips not matched. **Rejected by David for quality, see below** |

### Free generative engines, best first (researched 30.12.2026)
| Engine | Free allowance | Catch |
|---|---|---|
| **Kaggle, 2x T4 GPU, LTX-2.5 22B distilled GGUF** (picture + sound + lip sync to our own audio) | about 30 GPU hours a week (Kaggle docs), 12 h per session, no watermark added | Connected, see below. Third-party guides: github `damnquan07082004-hue/comfyui-kaggle-ltx23`, `rlna4e/Kaggle_Workspace_FreeGPU` (read before running). Fallback model: Wan 2.2 GGUF, silent |
| **Google Flow** (Veo 3.1 Lite, with sound) | 50 credits a day, 10 per clip of up to 8 s; Israel is on Google's country list | By hand in his Google account; no 1080p upscale; may be blocked at peak hours; sources disagree on the visible watermark |
| PixVerse app (not `platform.pixverse`, which is the developer site and showed 0) | 60 at signup + 30 a day | Watermark, 540p, no commercial use on the free plan: not for his business |

**Kaggle is connected and proven (31.12.2026).** The key is saved in the Default environment and injected for `www.kaggle.com`; no variable needed. Downloads redirect to `www.kaggleusercontent.com` (allowed). Existing private kernels under `davidbuzaglo20269` already work, so start from them, not from the third-party notebooks: `david-film-stills` (Qwen-Image-Edit 2511 Q4, 4 steps, stills) and `david-film-chase` (stills, then Wan 2.2 I2V 14B Q4 high+low noise, 4-step LoRA). Measured there: 544x960, 16 fps, 3 s per clip, 12-23 min per clip, silent. Frames checked: far better than the CPU film. 

**Main engine now: LTX-2.5 22B distilled GGUF in ComfyUI on 2x T4 (used for the full film on 31.12.2026).** Scripts: `scripts/kaggle/` (`push.py`, `wait.sh`, `out.sh`, `j_stills*.py` = Z-Image-Turbo stills 1088x1920, `mk.py` + `j_vid.py` = shots with native sound and lip sync to our own Hebrew audio, `still.py` = macro insert from a still, `cut.py` = final edit). Output 896x1600, 24 fps, 26-40 min per 4-6 s clip per GPU. Hebrew voice starts exactly 0.30 s into the clip.
- One clear action per shot. A jump + crash + breaking glass + running camera turned to mush.
- No Hebrew, quotes or the word "subtitles" in prompts (it burns text in). The last ~8 frames can glitch: trim them.
- Check the frames of every shot, large, before it goes into the edit. A weak shot is dropped, not hidden.
- The GPU queue can stall for hours even with quota left (31.12.2026: over 1.5 h). Push all shots early, and cut a complete film from what passed instead of waiting.
- Read source: `GET /api/v1/kernels/pull?userName=..&kernelSlug=..`; status: `/kernels/status`; file: `/kernels/output/download/USER/SLUG/FILE`; quota: `POST /api/v1/kernels.KernelsApiService/GetAcceleratorQuotaStatistics` with `{}` (30 h a week, resets Saturday 00:00 UTC).
- Real people: camera movement only, never generated actions.

The local CPU film (LTX 2B) was judged "garbage" by David on 30.12.2026: do not use it for a finished film again. Always make ONE hard test shot before a whole film.

Rejected (checked 28.12.2026): Hugging Face Spaces (generation is switched off in his connector, and his card settings ask each time); Picsart (5 credits); local Wan / MiniMax H3 (no GPU here; LTX 2B works, see above).

## Run
    bash .claude/skills/photo-to-video/scripts/setup.sh          # once per container, about half a minute
    ~/.cache/photo3d/venv/bin/python .claude/skills/photo-to-video/scripts/photo3d.py IN.jpg OUT.mp4 --move arc --seconds 3

One render at a time (two run out of memory). Test at `--size 540x960 --seconds 2`, look at a strip of frames, then render full size.

## Choose without asking
- Portrait: `arc`. Tool, hands, product, detail: `push`. Place: `rise` or `push`. A punchline or reveal: `vertigo`. End card: `pull`.
- Several photos: different move for each, 1.5-3 s each, alternate direction and distance, cut on the beat.
- If hair or a shoulder smears: lower `--strength` to 0.7. Busy light in the photo already: `--light 0.25`. Clean product look: `--dust 0`.
- Assemble with `ffmpeg-skill`; Hebrew captions per its `HEBREW.md`. A photo of a real person is only moved, never altered.
