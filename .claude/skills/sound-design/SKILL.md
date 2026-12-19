---
name: sound-design
description: Sound design and audio engineering for David's videos — music choice and licensing, SFX layers (whoosh, impact, riser, sub, ambience) placed to picture, ducking under voice, noise cleanup and loudness for Reels/TikTok/Shorts. Use whenever a video gets music or sound effects, or a mix sounds weak, cheap, robotic or too loud.
---
# Sound design

## Sources, in order
1. **Recorded** sounds with a commercial license (CC0 / CC BY): Mac `~/Documents/AI-VIDEO-STUDIO/assets/sfx`, FSD50K, BigSoundBank (CC0, no credit), SoundBible (check license). Keep credits in the project.
2. **Studio originals** `DAVID-CREATIVE-STUDIO/SOUND-LIBRARY/` (made by `tools/make_sfx.py`, studio-owned, free for commercial use): layers under recorded sounds for weight and air — never the only sound in an ad.
3. **Music**: a real producer track with a license for ads (Kevin MacLeod CC BY on the Mac by mood; archive.org CC BY/CC0). Never music built in code unless David asks (LESSONS 30.11). Ask David the mood first.
4. AI generators: Stable Audio Open Small (Stability Community License — free under $1M yearly revenue, gated download that needs David's own Hugging Face acceptance) and Woosh by Sony AI (weights CC BY-NC → **not for ads or paid work**). Not installed; see INSTALLED-TOOLS.

## Placement (30 fps)
| Moment | Layer | Timing |
|---|---|---|
| Hook frame | impact (heavy or punch) | frame 2, under the first word |
| Every camera move / cut with motion | whoosh (fast for ≤0.5 s moves) | starts 8 frames before the cut |
| Into the payoff / last scene | riser 1–3 s | ends exactly on the cut |
| Drop after silence | sub drop | on the beat after a 0.3 s gap |
| Whole video | room tone / ambience | −30 to −25 dB, fades 1.5 s |
| Scissors, clipper, spray | recorded foley only | on the visible action |

## Mix
- Voice on top; music ducked by sidechain (`vtool.py music`) ≈ −10 dB under speech.
- Final: −14 LUFS integrated, true peak ≤ −1 dB (`vtool.py loud`). Check with `vtool.py qa`.
- Cleanup of David's phone recordings: `ffmpeg -af "highpass=f=80,afftdn=nf=-25,loudnorm=I=-16"`.
- Verify by measurement and a spectrogram (`showspectrumpic`), not by assumption.
