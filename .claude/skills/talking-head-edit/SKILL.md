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
- **No melody** (he rejected it twice). Voice, few recorded effects matching the picture, tension strings. He can add a trending sound in Instagram.
- **A freeze resumes on the very same source frame** and at normal motion; the picture must not jump after it.
- **His voice (`voice.py`): deep but natural, never hoarse.** Start from the ORIGINAL lapel track (already clean, about -89 dB; vocal separation only adds hiss). Lower ONLY the pitch, with Praat PSOLA (`pitch.py`), by 2 to 2.8 semitones, and spare the phrase ends that are already low. No formant shift, no tanh saturation, no fast compressor release, no strong treble: that recipe (4 semitones) made him hoarse. Depth comes from +4 dB around 125 Hz and one slow 2:1 compressor. Proof: `hoarse.py` on old and new, HNR and CPPS must not be below the raw track.
- **Movement noise**: his hand, cloth and chair reach the lapel mic between words. The gate in `voice.py` opens only on speech and keeps soft consonants before it. Check with `spectro.py`: black between words. **The gate also eats a quiet s at the start or end of a word** (it happened on three words, among them the street name): run `gate_check.py`, list real consonants in `KEEP`, and confirm with speech recognition on the final file.
- **Effects must not sound like handling noise**: no gear, typing or mouse sounds; keep only the ringing part of the riser and only the hit plus the deep tail of the impact (`tonal`, `tailclean` in `mix.py`).
- **No rising-pitch sounds** (strings bent upward, mid-video risers, flash charge, whooshes): he heard "Formula 1" and rejected them. The strings in `mix.py` are retired; keep that layer muted.
- **New sounds are auditioned first**: a short numbered video (big number, Hebrew name, the moment it fits, each sound twice), he answers with numbers, only then they go in. Style: camera shutters and small, dry, real mechanical sounds. Source: FSD50K, CC0, cleaned of room noise and levelled.
- Never alter his face or body.

- **His sound style (28.12.2026, from the clip he sent)**: metallic riser that stops dead before the reveal, camera click and camera shutter alternating on each photo, short punch riser, deep cinematic impact on the big word, tiny ding. Grown-up, few, each on a frame that earns it. Effects duck about 14 dB above 170 Hz while he speaks. Final loudness about -13.5 LUFS.

## Customer review, before AND after the edit (standing order, 28.12.2026)
David should not have to list what is missing. Watch the whole thing as a man looking for a good barber who knows David only from this video, and fix or add without asking:
1. First second: do I stop? Is it clear who he is and what he offers?
2. Do I see the haircuts big and long enough to judge them (full screen, not only small cards), in natural skin colour?
3. When he explains something, do I see it (face structure: thin gold lines on a real client photo)?
4. Is any stretch of about 8 s without a visual event?
5. Does his voice sound natural, close and clean, with nothing scratching?
6. At the end: where is it, how do I book, and do I have about 2 s to read it?
Report honestly what cannot be checked: nothing here can listen, so tone is proven by measurements and he listens once.

## Pipeline (scripts are the working reference from the first edit, not a turnkey tool: paths and cue times belong to that video)
1. ASR word times, then a cut plan (segment, source in/out, speed, frame list). Freeze = speed near 0.
2. `plate.py`: take an empty-room frame, mask the clutter, fill with LaMa, register it to each camera position with SIFT (fixed shots: one homography; handheld: smoothed per frame).
3. Person matte (MODNet; BiRefNet for a fast entrance) is used ONLY to keep him untouched inside small clutter patches, to blend light softly (heavily blurred matte), and for a title behind him on entrance.
4. `render.py` (`t` = contact sheet at given seconds, `m` = 12 consecutive frames per start time, `r` = frame range). Jump cuts alternate wide and closer framing; a soft light pass covers scene changes only.
5. `mix.py`: voice chain and effects, no music. Then loudnorm to -14 LUFS, -1.5 dBTP.
6. Render 60-frame pieces, 3 at a time, then join; re-render only the pieces that changed.

## Short version for new clients (about 20 s)
`short.py` + `short_mix.py` recut the long edit by frame ranges: open on the question the viewer knows, his answer, the face lines, three results, address. No "it's official" news. Cut speech only at real word boundaries (check a spectrogram, neighbouring words glue together), punch in slightly after a cut inside one shot, and keep the booking line readable for at least 1.5 s.

## The one-pass rule (David, 28.12.2026)
David must never be the one who finds a defect. Do not send a version, wait for his correction and fix one thing. On the finished file, in this order, before he sees anything:
1. `scripts/full_check.py video.mp4 words.txt outdir <python with faster-whisper>`: format, loudness, dead sound, clicks, black or wrong frames, a foreign picture flashing inside a cut, still background, every spoken word heard. Set `ASR_MODEL` to the line that loads the Hebrew model.
2. Look with your own eyes at every sheet it writes (`look_*.png` with the app-covered areas in red, `cuts.png` = 8 consecutive frames around every cut), then lip sync (`sync.py`) and the list below.
3. Watch it once as a customer (section above).
4. Fix everything found, then run **the whole check again on the new file**, not only the part that changed. Repeat until it passes.
A red line is either fixed, or explained after looking at those exact frames; only then list it in `CLICKS_OK` / `MOVES_OK`. If a check is new or changed, first prove it catches a planted defect. A defect found in one version is checked in every other version of that video. Tell David what was checked and what cannot be (nobody here hears the sound).

## Check before sending (each of these was a real defect)
- **App safe area** (1080x1920): TikTok and Instagram cover about the bottom 384 px, the right 140 px below y 820, and the top 200 px. Every caption, address, call to action and photo card must sit inside; two-line captions start at y 1320. Draw the covered areas over a sheet before the full render.
- **Lip sync** (`sync.py`): near 0 ms per segment. DeepFilterNet delays sound by exactly 30 ms (1440 samples at 48 kHz); trim it.
- **Clipped words** (`cutq.py`), then speech recognition per segment on the **final mix**, not only on the voice: a word lost under an effect means the effect goes down there.
- **Captions**: show the not-yet-spoken words of the line faintly so the line stays centred; time them on the new timeline, with onsets inside a freeze measured on the finished voice.
- **Motion, not stills**: `m` strips over every freeze and gesture, and `qa_motion.py` (background movement per shot must stay near 0.1 px per frame; larger only when he crosses the measured area) plus its sheet of 3 frames before and after every cut.
- A sheet of every half second, read word by word: fonts here have no comma or digits (they show as an empty box).
- Dark spots on forehead or arm: a background-cleaning mask ate skin. Exclude skin from every such mask, then run `chk.py` over all frames (it must print only `end`).
- Leftovers stuck to the person (bottles, tap, dustpan) when a hand passes in front.
- Captions over hands need a soft shade beneath.
- `voice_quality.py` (DNSMOS): background score of the finished speech must stay near the source (about 4.0). Compare a spectrogram with the source: between words it must be black.
- ASR on the final mix, to prove every word is audible over the music.
- Wait for an earlier render to end before starting another on the same files.
