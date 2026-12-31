---
name: video-agent
description: Local command-line editor for longer or multi-clip videos - assembles many clips from an edit list with written reasons, split edits (sound before picture), pacing report, tightening of long pauses, cutting on the beat, transitions, colour looks, text/image overlays, audio cleaning and music ducking. Use for "edit this into a documentary / montage / vlog / tutorial / trailer", joining several clips, or fixing rhythm and sound. For one person talking to camera into a Reel use reel-editor.
---

# video-agent

Free and local. Command reference: `REFERENCE.md`. Craft guides, read the one you need in `craft/`:
`editor` (start here for "turn this into a ..."), `edl-edit`, `cutting-rhythm`, `filler-removal`, `captions`, `reframe-social`, `video-transitions`, `video-overlay`, `audio-edit`, `color-grade`, `remotion-graphics`. Upstream text calls these "skills"; here they are files.

## Run
```bash
cd .claude/skills/video-agent
export UV_PROJECT_ENVIRONMENT=~/.cache/video-agent-venv     # keeps the environment out of the repo
uv run video-agent info /abs/in.mp4                          # always absolute paths, output outside the repo or in reels/
uv run video-agent edl /abs/edit.json -o /abs/out.mp4 --report
```

## House rules
- Never use `vfx-edit` / `grok-edit` / `--extra vfx`: paid key. Its guide was left out on purpose; ignore mentions of `grok-video-edit`.
- Hebrew: `VIDEO_LANG=he` is the default (ivrit-ai model through whisper-cli). For another language set `VIDEO_LANG=en` and download the multilingual model named in `setup-video-tools.sh`.
- Always read the Hebrew transcript and correct it before burning captions (`transcribe --srt`, edit, `captions --srt`).
- `edl` does not level the sound unless `edit.json` has `"audio_fix": "loudnorm=I=-14:TP=-2:LRA=11"`. Always set it.
- Finish with `quality-critic` on the output file.

Changes against upstream (agamm/video-agent, MIT) are marked "house change" in the code.
