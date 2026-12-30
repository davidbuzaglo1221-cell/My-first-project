# Free local film: people who really move (tested 29.12.2026, CPU only, 4 cores with AMX, 15 GB)
Order: `get.sh` (models) -> `klein_embed.py` -> `klein_gen.py` (stills) -> `ltx_embed.py` -> `ltx_gen.py id:frames` (motion).
- Stills: FLUX.2 klein 4B (Apache-2.0), 576x1024, 4 steps, about 75-100 s each. Pass the character still as a reference: the same face, clothes and room hold across shots. A photo of the real salon as a reference gives the real room.
- Motion: LTX-Video 2B 0.9.8 distilled (RAIL-M / OpenRAIL-style licence: read it before selling the model output as a service), first frame = the still, 24 fps, about 160 s per 57 frames, 370 s per 97.
- One heavy process at a time. `hf download` fails here (xet host blocked); `get.sh` uses curl on resolve links. Total time for 30 shots: about 3 hours.
- `klein_embed.py ID...` updates `klein_emb.pt`; on the first run start from an empty dict saved to that file.
- Model configs needed besides the weights: `ltx/transformer`, `ltx/scheduler`, and `ltx/vae95/config.json` from `Lightricks/LTX-Video-0.9.8-13B-distilled/vae`.
Lessons: say "hand stays in frame the whole time" or hands leave; `HOLD=1` pins the last frame too; reverse a clip to turn "away" into "reveal"; one short action per shot; ask for bare paper and composite Hebrew text afterwards; barber scissors come out wrong: use real footage for them.
Only fictional people are generated. A real person's photo (David included) is only moved by a camera, never given new actions, clothes or places.
Music that works from here: `benjamin-paine/free-music-archive-full` on Hugging Face, filtered by allow_commercial_use. Real sound effects: `Fhrozen/FSD50k`.
