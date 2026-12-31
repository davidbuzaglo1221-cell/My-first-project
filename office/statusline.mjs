#!/usr/bin/env node
// Claude Code status line: keeps the last known subscription usage for the office meter, and prints it.
import { mkdirSync, writeFileSync, renameSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
let raw = ''; for await (const c of process.stdin) raw += c;
let d = {}; try { d = JSON.parse(raw); } catch { /* print nothing rather than break the prompt */ }
const { five_hour, seven_day } = d.rate_limits ?? {};
if (five_hour || seven_day) {
  const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), '.data'), file = path.join(dir, 'limits.json');
  try { mkdirSync(dir, { recursive: true }); writeFileSync(file + process.pid, JSON.stringify({ five_hour, seven_day })); renameSync(file + process.pid, file); } catch { /* meter stays as it was */ }
}
const pct = (w, n) => Number.isFinite(w?.used_percentage) ? `${n} ${Math.round(w.used_percentage)}%` : null;
console.log([pct(five_hour, 'חמש שעות'), pct(seven_day, 'שבוע')].filter(Boolean).join(' · '));
