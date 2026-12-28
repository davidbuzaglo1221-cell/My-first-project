---
name: talking-head-edit
description: Edits David's real talking-to-camera footage into a premium vertical Reel - cut dead air, tidied real room, warm side light with rays, Hebrew word-by-word captions, freeze + shutter when he points, inserted client clip, deep clean voice and real sound effects. Use when he sends a video of himself speaking and asks to edit it.
---

# Talking-head edit

Rules David set (28.12.2026):
- **Keep his real room.** Never replace it or black it out. Tidy it instead (mannequin, coats, broom, air conditioner), and check mirrors too. Light is warm, home-like, with soft rays from the side and no visible sun.
- Points somewhere: freeze about 1 s, ONE photo at that place, gone, then the next in another place. Never all together. Camera shutter on each.
- Empty chair for about one second, light turns on, he walks in: keep this kind of opening.
- He stays steady in frame. Movement comes from light, words and photos.
- Everything he says gets a caption; one or two gold words per line. Cut repeats, keep the most confident take. Send him the exact word list first.
- **Never cut him out and paste him on a rebuilt background.** The real footage is the picture; the camera is locked, so the crop per shot is constant. No head lock, no zoom or whip inside a shot: they move the background.
- **No melody** (he rejected it twice). Voice, recorded effects matching the picture, silence. He can add a trending sound in Instagram.
- **A freeze resumes on the very same source frame** and at normal motion; the picture must not jump after it.
- His voice: his own recording, vocals separated, pitch about 6% lower with formants kept, chest up, mud down, de-essed, gated.
- Never alter his face or body.

## Pipeline (scripts are the working reference from the first edit, not a turnkey tool: paths and cue times belong to that video)
1. ASR word times, then a cut plan (segment, source in/out, speed, frame list). Freeze = speed near 0.
2. `plate.py`: take an empty-room frame, mask the clutter, fill with LaMa, register it to each camera position with SIFT (fixed shots: one homography; handheld: smoothed per frame).
3. Person matte (MODNet; BiRefNet for a fast entrance) is used ONLY to keep him untouched inside small clutter patches, to blend light softly (heavily blurred matte), and for a title behind him on entrance.
4. `render.py` (`t` = contact sheet at given seconds, `m` = 12 consecutive frames per start time, `r` = frame range). Jump cuts alternate wide and closer framing; a soft light pass covers scene changes only.
5. `mix.py`: voice chain and effects, no music. Then loudnorm to -14 LUFS, -1.5 dBTP.
6. Render 60-frame pieces, 3 at a time, then join; re-render only the pieces that changed.

## Check before sending (each of these was a real defect)
- **Motion, not stills**: `m` strips over every freeze and gesture, and `qa_motion.py` (background movement per shot must stay near 0.1 px per frame; larger only when he crosses the measured area) plus its sheet of 3 frames before and after every cut.
- A sheet of every half second, read word by word: fonts here have no comma or digits (they show as an empty box).
- Dark spots on forehead or arm: a background-cleaning mask ate skin. Exclude skin from every such mask, then run `chk.py` over all frames (it must print only `end`).
- Leftovers stuck to the person (bottles, tap, dustpan) when a hand passes in front.
- Captions over hands need a soft shade beneath.
- ASR on the final mix, to prove every word is audible over the music.
- Wait for an earlier render to end before starting another on the same files.
