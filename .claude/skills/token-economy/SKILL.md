---
name: token-economy
description: Keep the studio fast and cheap in tokens and time — when to delegate, how to read files, how to batch renders and avoid duplicated work. Use at the start of large multi-step jobs and whenever a task starts to sprawl.
---
# Token and time economy
- **Read narrowly:** grep first, read the lines you need; never dump node_modules, logs or JSON over 200 lines into context — summarize with `jq`/`python -c`.
- **Delegate only for parallel, independent work** (e.g. sound design while motion renders). A subagent restarts cold; a 2-minute task stays inline.
- **Reuse before building:** check `DAVID-CREATIVE-STUDIO/SKILLS-REGISTRY.md`, `PROJECT-TEMPLATES/` and `TITAN-BUSINESS-OS/skill-library/CATALOG.md` before writing anything new. No duplicate skills.
- **Render smart:** preview stills (`remotion still --frame=N`) before full renders; render at full size once; keep `node_modules` installed per template, not per project.
- **Quiet commands:** `--log=error`, `-loglevel error`, `| tail -n 20`. David sees command output; keep it short and Hebrew where possible.
- **One question, not five.** Decide professionally; ask David only what changes the result.
- Skill-library helpers: `caveman/caveman-stats` (session token usage), `ecc/token-budget-advisor`.
