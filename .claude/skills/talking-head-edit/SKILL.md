---
name: talking-head-edit
description: Edits David's real talking-to-camera footage into a premium vertical Reel - cut dead air, tidied real room, warm side light with rays, Hebrew word-by-word captions, freeze + shutter when he points, inserted client clip, real sound effects and producer music. Use when he sends a video of himself speaking and asks to edit it.
---

# Talking-head edit

Rules David set (28.12.2026):
- **Keep his real room.** Never replace it or black it out. Tidy it instead (mannequin, coats, broom, air conditioner), and check mirrors too. Light is warm, home-like, with soft rays from the side and no visible sun.
- Points somewhere: freeze about 1 s, ONE photo at that place, gone, then the next in another place. Never all together. Camera shutter on each.
- Empty chair for about one second, light turns on, he walks in: keep this kind of opening.
- He stays steady in frame. Movement comes from light, words and photos.
- Everything he says gets a caption; one or two gold words per line. Cut repeats, keep the most confident take. Send him the exact word list first.
- Sounds match what is on screen (shutter, tap, typing, whoosh), real recordings. Music by a real producer with a commercial-use licence; put the credit in the post text.
- Never alter his face or body.

## Pipeline (scripts are the working reference from the first edit, not a turnkey tool: paths and cue times belong to that video)
1. ASR word times, then a cut plan (segment, source in/out, speed, frame list). Freeze = speed near 0.
2. `plate.py`: take an empty-room frame, mask the clutter, fill with LaMa, register it to each camera position with SIFT (fixed shots: one homography; handheld: smoothed per frame).
3. Person matte with MODNet; BiRefNet for fast entrances, where MODNet breaks.
4. `render.py` (`t` = contact sheet at given seconds, `r` = frame range): tidied room, warm grade, rays, behind-the-person titles, person, captions, photos. `morph.py` smooths jump cuts.
5. `mix.py`: voice, ducked music on the beat grid, effects. Then loudnorm to -14 LUFS, -1.5 dBTP.
   Impact kit he asked for: riser (whoosh reversed) into each big word, deep hit under it, music cut to silence just before, soft tap on gold words, viewfinder corners on each photo, small zoom on hits, whip and light leak between scenes.
6. Render 90-frame pieces, 3 at a time, then join.

## Check before sending (each of these was a real defect)
- A sheet of every half second, read word by word: fonts here have no comma or digits (they show as an empty box).
- Dark spots on forehead or arm: a background-cleaning mask ate skin. Exclude skin from every such mask, then run `chk.py` over all frames (it must print only `end`).
- Leftovers stuck to the person (bottles, tap, dustpan) when a hand passes in front.
- Captions over hands need a soft shade beneath.
- ASR on the final mix, to prove every word is audible over the music.
- Wait for an earlier render to end before starting another on the same files.
