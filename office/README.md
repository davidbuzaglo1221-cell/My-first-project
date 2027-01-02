# The office
A 3D view of David's Claude Code agents. Runs only on this computer (`127.0.0.1`), reads the logs under `~/.claude/projects`, never writes there.

- Open on the Mac: double-click `פתיחת המשרד.command`. Or `npm ci && npm start`, then http://localhost:4317.
- Rooms, names, colours, bodies and which project folder belongs to which room: `config.json` (deepest matching folder wins).
- State: main conversation = lead; subagents = developer, tester or guest by `agentType` and task description (`lib/office.js`).
- A permission prompt is not written to the logs, so only questions and plan approvals show as waiting.
- Usage meter: hidden until `statusline.mjs` is set as Claude Code's status line. That changes Claude Code settings: David's approval first.
- Private demo link (sample data, no logs): `python3 share.py SNAPSHOT.json OUT_DIR`, then publish OUT_DIR as an artifact.
- Tests: `npm test`.

Front end: `kit.js` (materials, merging, walking map), `rooms.js` (rooms), `people.js` (bodies, typing, walking), `ui.js` (menu, card), `main.js` (camera, light, who goes where).
