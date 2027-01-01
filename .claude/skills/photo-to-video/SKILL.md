---
name: photo-to-video
description: Turns David's still photos into cinematic video - a moving camera around the subject (arc, push, pull, vertigo, rise), travelling light, dust and grain - free, local, no approval cards. Use when he sends a photo and wants it animated, "like it was filmed", 360, orbit, cinematic scene, or a video from photos; also decides when a generative engine is needed instead.
---

# Photo to video

Say honestly which of the two it is. Never present camera motion as generated footage.

| He wants | Engine | Limits |
|---|---|---|
| The photo to feel filmed: camera moves around the person, light crosses the face | `scripts/photo3d.py` (local, free, commercial use OK, private: nothing is uploaded) | An arc of a few degrees. No walking, talking, blinking, no back of the head |
| A full 360 orbit, or people who move, or a scene from a prompt | Canva `create-video`, guide `generic`, engine `h3max` (up to 15 s, 9:16, first frame from his photo) | Canva monthly AI limit (his free plan: TWO 15 s videos used up January 2027, resets 1.2.2027, so every job must be final quality with a full direction plan. Measured: a 15 s text-only job worked on 1.1.2027, ready in under 5 minutes, native 768x1344). Write at most 5 shots, one camera move each, and never name the filming device. For a true one-take, mark every storyboard transition `continuous` and say "one unbroken take" in the concept; then add the fast/slow ramp in the edit (drop frames, no interpolation). Each call may show him a card: collect the whole job into ONE call |

Rejected (checked 28.12.2026): Hugging Face Spaces (generation is switched off in his connector, and his card settings ask each time); Picsart (5 credits); local Wan / LTX / MiniMax H3 (no GPU here).

## Run
    bash .claude/skills/photo-to-video/scripts/setup.sh          # once per container, about half a minute
    ~/.cache/photo3d/venv/bin/python .claude/skills/photo-to-video/scripts/photo3d.py IN.jpg OUT.mp4 --move arc --seconds 3

One render at a time (two run out of memory). Test at `--size 540x960 --seconds 2`, look at a strip of frames, then render full size.

## Choose without asking
- Portrait: `arc`. Tool, hands, product, detail: `push`. Place: `rise` or `push`. A punchline or reveal: `vertigo`. End card: `pull`.
- Several photos: different move for each, 1.5-3 s each, alternate direction and distance, cut on the beat.
- If hair or a shoulder smears: lower `--strength` to 0.7. Busy light in the photo already: `--light 0.25`. Clean product look: `--dust 0`.
- Assemble with `ffmpeg-skill`; Hebrew captions per its `HEBREW.md`. A photo of a real person is only moved, never altered.
