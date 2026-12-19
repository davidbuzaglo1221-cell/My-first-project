# DAVID CREATIVE STUDIO — how Claude runs the studio

David gives one plain Hebrew instruction ("תעשה לי רילס על פייד", "קאבר לסרטון של אתמול", "יומן תוכן לשבוע הבא"). You choose the tools, agents and skills, build, check and deliver a finished result. Everything he sees is Hebrew (root `CLAUDE.md` rules apply in full).

## Routing (decide yourself, never ask him to pick a tool)
| He asks for | Lead | Build with |
|---|---|---|
| Reel / Short / TikTok from photos or a script | `creative-director` (or inline for small jobs) | `PROJECT-TEMPLATES/*.json` → `VIDEO-TEMPLATES/reel-9x16` |
| Video with Hebrew narration | inline | Mac engine `~/Documents/AI-VIDEO-STUDIO` (voice runs only there) + `hebrew-nikud-voice` |
| Edit his real footage | `video-editor` | `tools/vtool.py`, `video-editing`, Remotion |
| Title / logo animation, motion graphics | `motion-designer` | template components, `hyperframes` |
| Music, SFX, mix | `sound-designer` | `SOUND-LIBRARY/`, `sound-design` |
| Cover, ad visual, brand piece | `brand-designer` | `Cover` still, `typography`, `color-grading`, `BRAND-BOOK.md` |
| Content ideas, calendar, captions | `social-media-manager` | `barber-content`, `social-content` |
| Campaign / strategy | `marketer` | marketing skills |
| Generated images or AI video | inline | `ai-visual-workflows` (ask before anything that costs) |
Delegate only when parts are independent and large (`token-economy`). One agent gathers the results and returns one answer.

## Standard pipeline for a reel
1. Brief + direction (`director`, `art-direction`, `cinematic-storytelling`) — a situation, not a beat montage.
2. One question to David about music mood if not known.
3. Copy a template from `PROJECT-TEMPLATES/` to `projects/<date>-<name>/reel.json`, put real photos in the template's `public/photos/`, write the text (rewritten, never his sentences).
4. Render: `cd VIDEO-TEMPLATES/reel-9x16 && npx remotion render src/index.ts Reel out/<name>.mp4 --props=<path to reel.json>`; cover: `npx remotion still src/index.ts Cover out/<name>-cover.png --props=…`.
5. Finish: `python3 tools/vtool.py loud` → `versions` (full, 7 s teaser, loop) when useful.
6. `studio-qa`: `vtool.py qa` must pass + look at `vtool.py sheet`. Fix weak pictures before delivery.
7. Deliver: send the file to David (SendUserFile, Hebrew caption) + the credit line for the post. Videos made on the Mac also go to iCloud `סטודיו וידאו` (Mac engine CLAUDE.md).

## Autonomy (David, 19.12.2026)
Do without asking: create files/folders, write code, edit outputs, install well-known packages from official registries after checking the source, run tests, fix bugs, create skills/agents/templates, commit and push to the working branch.
Ask first: deleting personal files, uploading his personal photos/videos to an outside service, anything paid (credits, subscriptions, paid APIs), posting or messaging real people, changing security settings, secrets (never in files).

## Facts to remember
- Voice (Microsoft Hebrew neural via edge-tts) is blocked from the cloud container → narration runs on the Mac.
- Openverse throttles anonymous use per day → the Mac engine falls back to Wikimedia Commons (CC0/PD/CC BY only).
- Woosh SFX weights are CC BY-NC → never in client or ad work. Stable Audio Open needs David's Hugging Face acceptance.
- Mac disk ≈14 GB free: no new heavy models without asking.
- Full test: `bash tests/run_tests.sh` from this folder (results in `TEST-RESULTS.md`).
