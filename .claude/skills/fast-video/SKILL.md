---
name: fast-video
description: House standard for every video made for David — fast-cut vertical Reels/TikTok in Hebrew with kinetic captions, a one-second hook, beat-synced edits and an energetic voice. Use for any video, promo, reel, story or animated clip, before writing code.
---

# Fast video standard

Never slow. The viewer decides in the first second.

## Structure
- **Hook 0–1 s**: a bold statement, a question or a striking visual on frame 1 (no logo intro, no fade from black).
- Shots of **0.4–1.2 s**; nothing static longer than 1.5 s — add a push-in, a pan or text motion.
- One idea per beat; end with a clear call to action (book / follow / message) in the last 1.5 s.
- Default length 15–30 s; 9:16, 1080×1920, 30 fps (60 for fast motion). Keep text inside the safe zone (top 250 px and bottom 350 px stay clear for the app UI).

## Editing language
- Cut on the beat: detect beats from the music (or set BPM) and place cuts on them.
- Transitions: whip pan / smear, zoom punch, slide with motion blur, flash frame, match cut. Each ≤ 8 frames. Vary them; never the same one twice in a row.
- Kinetic captions in Hebrew RTL: 1–3 words at a time, big bold font (Heebo/Assistant 900), word-level highlight synced to the voice, slight pop-in (spring), high contrast with stroke/shadow.
- Speed ramps, light camera shake on hits, subtle grain; colour grade consistent across shots.
- Sound design: whooshes on transitions, hits on reveals, music ducked under the voice.

## Voice
- Energetic, alive, presenter-level: short sentences, faster rate (+10–20%), lively pitch, emphasis on key words. Prefer ElevenLabs (multilingual, expressive) when the connection works; otherwise edge-tts `he-IL-AvriNeural` / `he-IL-HilaNeural` with `--rate=+15%` and a slight pitch lift.
- Word timestamps drive the captions (`remotion-captions`).

## Build and check
- **Last gate, always:** `quality-critic` on the final MP4. Exit code 1 or unopened contact sheets = not ready.
- Build with Remotion (`remotion-best-practices` routes to the rest); one composition per format.
- Before showing David: render, extract a contact sheet of frames every 0.5 s and look at it; check no shot exceeds 1.5 s, captions never overflow or overlap the safe zones, audio has no clipping (loudnorm −14 LUFS for social), and the hook works with sound off.
- Deliver the MP4 file plus a cover frame, with a Hebrew one-line caption and hashtags ready to paste.

## Generated video: the standing level (David, 01.01.2027)
Floor = the one-take Porsche and helicopter chase he approved ("סבבה לגמרי"); every new video aims above it.
1. **Model**: before a project, look at the current blind-vote board (artificialanalysis.ai, with audio; image-to-video is a separate board) and use the strongest one he can reach without paying. 01.01.2027: Canva `h3max` (about 13th). Canva's stronger engine is refused on his current plan; Kling 4.5 Preview leads the board. Anything paid: say what it gives and costs, and let him decide.
2. **Direction plan before the prompt**: for every moving thing write its travel direction and which end faces the lens in EVERY beat. Put it in `continuity` and repeat it in the beat. A chase = everything travels one way.
3. **Lock the look**: colour, stripes, wheels, clothes, said plainly and the same in every beat. If the subject matters, use a real photo as reference.
4. **Shape**: one unbroken take or a few motivated cuts; one camera move per beat; a fast, slow, fast contrast; the strongest image on frame 1 and a real payoff at the end.
5. **Edit**: speed ramp by dropping frames, 1080x1920, -14 LUFS. Sound from the scene itself; if it is thin, layer real recordings (FSD50K CC0/CC BY). Music only after asking him.
6. **Continuity watch**: see `quality-critic`. A visible contradiction = make it again or cut around it, and tell him.

## Genre playbook (think outside the box, look human, never try-hard)
The rule for every genre: **attention-grabbing but effortless**. Real moments, confident rhythm, humour where it fits; no stock-photo look, no over-decorated templates.
- **Barber / personal brand**: POV shots ("POV: you finally found your barber"), satisfying transformation (before → hard cut on the beat → after), ASMR close-ups of clippers and razor lines, guard numbers as kinetic text, a reveal with a mirror turn. Series mix: one for clients (offer + CTA), one for views (satisfying / trend audio), one for laughs (client situations, "types of clients in the chair"), one for trust (process, hygiene, tips).
- **Fitness**: rep-synced cuts, counters and timers on screen, myth vs fact, 3-move mini workouts, before/after progress with dates.
- **Kids**: bright saturated palette, round friendly shapes, bouncy springs (overshoot), slower cuts (1–2 s) with big clear words, sing-along rhythm, sound effects (boing, pop), characters that are original. Calm endings; no flashing or scary moments.
- **Action / fight style**: speed ramps (slow → fast on impact), impact frames (1–2 frames of inverted or white flash), heavy camera shake on hits, motion-blur whips, bass drops on punches, comic-style hit words. Choreographed or animated only — never real violence against real people.
- **Comedy / situations**: setup → pause (silence beat) → punchline cut; zoom-in on the reaction; caption-as-inner-voice; meme-timing.
- **Human feel**: handheld micro-shake, natural grain, imperfect real footage from David's phone beats any perfect render. When realistic people are needed and no footage exists, use AI video generation through the connected tools (Canva / Picsart) only if the result is convincing; otherwise use stylised graphics rather than uncanny fake humans.

## Reference build
`reels/reel-01` — 15 s, 120 BPM, drop at 3 s, a hit every beat: original synthesized beat (`tools/music.py`), Heebo fonts bundled locally, Remotion composition with zoom/whip/drop entries, chroma split, beat pulse, shake on hits, grain and flash frames. Render with the local headless shell:
`npx remotion render src/index.ts Reel out/reel.mp4 --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --concurrency=2 --timeout=120000`
Notes: edge-tts cannot connect from the cloud container (the proxy blocks WebSockets); ElevenLabs currently rejects the key. Until fixed, reels are music + kinetic text, or narration rendered elsewhere.

## Before building (David, 30.11.2026)
- Ask David one question with options about the music style and mood before every video; never assume.
- Every ad needs a situation (a real moment, a problem, a change), not only screens on a beat. For the personal-growth app: a life moment the app answers. Rhythm serves the story.

## Music and SFX (David, 30.11.2026)
- Music = a real producer's track with a license that allows ads (archive.org items uploaded by the artist, CC BY / CC0; credit line in the post). Tempo-match to the edit with ffmpeg atempo and land the song's drop on the first cut and its second drop on the logo. Never compose the music in code unless David asks.
- SFX = real recordings (FSD50K on Hugging Face, CC0/CC BY only): camera shutter on reveals, keyboard under typed lines, swooshes on every cut, zipper on fast scrolls, wind under big moves, tape stop into one beat of silence. Reference: `reels/ad-01/tools/music3.py`.

## Looks human, not AI (David's rule — reel-02 is the reference)
The "AI look" = gold-on-black luxury, centred giant word on every beat, chroma split, synthetic beeps. Avoid it. Human editors:
- **Breathe**: not every beat is a cut. Mix fast cuts with one hold, one freeze, one silence.
- **Editing moves people recognise**: tape stop into silence, typing an app-style caption (white box, black text), hand-drawn marker circles/arrows/strike-throughs, a word crossed out and rewritten by hand, inverted flash cards, a camcorder REC + timecode, gate weave, dust, film grain.
- **Off-centre, editorial type**: a serif (Frank Ruhl Libre 900) for statements, a plain sans for captions, a marker hand (Amatic SC) for notes. Text right-aligned (RTL), allowed to sit at an edge.
- **Monochrome + one accent** (marker red) instead of gold everything.
- **Real sound**: recorded-sample instruments (FluidSynth + FluidR3_GM soundfont: `apt-get install fluidsynth fluid-soundfont-gm`), trending genre (phonk: pitched cowbell = GM Agogo program 112, 808 with glide, halftime drums, triplet hat rolls), vinyl crackle, foley (typing, shutter, marker). Never pure synthesized beeps.
- **Words**: charismatic, short, certain. State, don't persuade. No sales lines, no exclamation marks, no emojis on screen. Example voice: "לא הולך אחרי העדר. יוצר אותו." / "לא מסביר. לא מתנצל. עושה."

## Cinematic reference David loved (01.01.2027): `reels/ignition`
One idea joining two worlds (barbershop cut as a race car). Real licensed footage from few shoots so faces and light match; licence checked per clip; 4K sources for the vertical crop. Cuts on a producer's track (quiet build, drop, dead stop), recorded SFX, one unified grade, other brands' logos kept out. Then a self-review round before showing.
