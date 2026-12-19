---
name: studio-qa
description: Quality control gate for everything the creative studio ships — video, cover, image, sound. Runs measurable checks (format, loudness, black frames, captions inside safe zones, licenses, Hebrew niqqud) and a by-eye review against the brand book before David sees anything. Use before every delivery.
---
# Studio QA (no delivery without it)
1. **Measure:** `python3 DAVID-CREATIVE-STUDIO/tools/vtool.py qa FILE` → `passed: true` (1080×1920, h264, audio, −16…−12 LUFS, true peak ≤ −0.5 dB, no black gaps, ≤ 90 s). On the Mac engine: `projects/<id>/qa.json` `passed: true`.
2. **Look:** `vtool.py sheet FILE sheet.jpg 8` and open it. Every frame: on-topic picture (no random houses or libraries), faces not covered by text, text inside safe zones, one grade across shots.
3. **Listen:** voice on top, no clipping, SFX on the motion, music ducked; Hebrew voice read from fully-voweled text (`hebrew-nikud-voice` checker passed), masculine address, ספר = סַפָּר.
4. **Rights:** every photo/music/SFX has a license that allows commercial use; credits saved; credit line ready for the caption. No CC BY-NC (e.g. Woosh weights) in client work.
5. **Brand:** against `DAVID-CREATIVE-STUDIO/BRAND-BOOK.md` — serif headline ≤ 3 words, ivory + one gold accent, no exclamation marks or emojis on screen, no David sentence pasted.
6. **Report honestly:** what passed, what was fixed, what is still weak. Never "works" without the check.
