---
name: openmontage
description: Launch OpenMontage, the open-source agentic video production system (12 pipelines, 100+ tools), when the user explicitly asks for OpenMontage. For David's normal videos prefer fast-video, hyperframes and remotion-*.
---
# OpenMontage (on demand)

OpenMontage is a full application (about 165 MB, AGPL-3.0), so it is not vendored into this repo. Fetch it only when asked:

1. `git clone --depth 1 https://github.com/OpenMontageInc/OpenMontage.git "$CLAUDE_SCRATCHPAD/OpenMontage"` (use the session scratchpad, never inside the project).
2. Read its `README.md`, `AGENTS.md` and `.claude/skills/` fully before running anything.
3. Install: `python3 -m venv .venv && . .venv/bin/activate && pip install -r requirements.txt && (cd remotion-composer && npm install) && pip install piper-tts && cp .env.example .env`.
4. Many pipelines need paid API keys. Before asking David for any key, run the 6 checks in `CLAUDE.md` (Standing work rules, rule 2) and use a free pipeline when one exists.
5. License: AGPL-3.0. Output videos are fine for commercial use; do not ship modified OpenMontage code inside a product without publishing its source.
