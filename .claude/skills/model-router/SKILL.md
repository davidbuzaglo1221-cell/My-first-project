---
name: model-router
description: Picks the right model, agent and skills for every task and keeps token use low. Use automatically at the start of any coding, debugging, refactoring, research, design, video, build, optimize or "fix this" request (Hebrew or English), and whenever deciding whether to delegate to a subagent, which model a subagent should run on, or when a subagent failed and the work must be escalated.
---

# Model router

Verified on this account (17.12.2026, real `claude -p --model X` calls): `haiku` = claude-haiku-5-5, `sonnet` = claude-sonnet-5-5, `opus` = claude-opus-5-5 all answer. `fable` (Fable 5.2) is refused: "requires usage credits" = paid. **Never route to fable** unless David approves paying for credits; then re-test it.

## 1. Tiers
| Tier | Model | Agent(s) | Use for |
|---|---|---|---|
| FAST | haiku | `scout` | find files/symbols/values, extract facts, list, format, mechanical repeats |
| BALANCED | sonnet | `builder`, `researcher`, `qa-security` | implement a clear task, multi-file edits, tests, docs research, QA runs |
| DEEP | opus | `architect`, `reviewer`, `designer`; main session | plans, architecture, hard/repeated bugs, security, art direction, independent review |
| FRONTIER | fable | none | disabled (paid). Do not use. |

The main session runs on whatever model David's session runs (check `get_session` when asked; never claim a switch you did not see). It orchestrates and decides; it does not do mechanical sweeps itself when they are large.

## 2. Decide in this order
1. **Do it inline** when it takes fewer than ~3 tool calls or the files are already in context. Spawning has a cold-start cost; never spawn for trivia.
2. **Big search / extraction** (many files, unknown location) -> `scout` (haiku). Codebase question with a graph -> `graphify` first.
3. **Clear implementation task** -> `builder` (sonnet), one task per agent, with paths, the goal and how to verify.
4. **Design decision, plan, root cause, security** -> `architect` (opus) or do it in the main session if already on opus.
5. **Before merge/ship** -> `reviewer` (opus) on the diff; `qa-security` (sonnet) for tests and browser checks.
6. Parallel agents only for truly independent work (`dispatching-parallel-agents`). Never two agents on the same files.
7. Override per call with the Agent tool's `model` only to escalate, never to downgrade critical work.

## 3. Escalation
- A haiku/sonnet agent fails twice for the same reason, reports ambiguity, or the task touches security, data loss or architecture -> re-run with the next tier up (scout -> builder/researcher -> architect).
- Never use haiku for architecture, security or final review. Never use opus for grep, renames or formatting.

## 4. Skill routing (no slash commands, ever)
The `director` skill holds the full routing table. Short version:
| Request | Skills |
|---|---|
| Build an app / site | `premium-app` or `design-taste-frontend`, `art-direction`, `impeccable`, `webapp-testing` |
| Improve a design | `art-direction`, `impeccable`, `web-design-guidelines`, `make-interfaces-feel-better`, `designer` agent |
| Edit / make a video | `fast-video`, `video-editing`, `remotion-*`/`hyperframes`; `hebrew-nikud-voice` before any Hebrew voice |
| Research a technology | `researcher` agent, `Firecrawl:read-docs`, library `deep-research` |
| Fix a bug | `systematic-debugging`, `ponytail`, then `reviewer` |
| Understand / optimize a codebase | `graphify` (map), `ponytail`, library `react-performance` / `vercel/react-best-practices` |
| Code of any kind | `ponytail` + `karpathy-guidelines`; `test-driven-development` when tests exist |
| React Native / Expo | library `vercel/react-native-skills`, `expo/*` |
| Backend, DB, security | library `backend-patterns`, `api-design`, `security-review` |
Anything else: `grep -i '<topic>' TITAN-BUSINESS-OS/skill-library/CATALOG.md`, read that SKILL.md, follow it.

## 5. Token economy (never at the cost of verification)
- Deterministic first: Grep/Glob, `graphify def|callers|importers|outline`, scripts, `jq`, before reading files. Read line ranges, not whole files; never re-read an unchanged file already in context.
- Codebase map: `graphify update <src-folder>` (AST only, free, ~5 s, cached; output in `graphify-out/`, git-ignored). Rebuild only when code changed; reuse otherwise.
- Skills load progressively: descriptions only until used. Keep `CLAUDE.md` short; details live in skills.
- Delegate big research in bounded batches (say how many sources / files max). Ask agents for conclusions with `path:line`, not file dumps.
- No repeated status reports; one short progress line, then the result.
- Tokens saved never excuse skipping tests, builds, screenshots or listening checks.
