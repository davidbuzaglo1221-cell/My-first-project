import { readdir, readFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import path from 'node:path';
import { Transcript } from './transcript.js';

const TEST = /\b(qa|test\w*|review\w*|verif\w*|audit\w*|check\w*)\b|בודק|בדיק|ביקורת/i;
const BUILD = /\b(build\w*|develop\w*|implement\w*|fix\w*|code|engineer)\b|מפתח|בני|לבנות|תיקון/i;
export function roleOf({ agentType = '', description = '' } = {}) {
  if (TEST.test(description)) return 'tester';       // the task description decides first
  if (BUILD.test(description)) return 'developer';
  if (TEST.test(agentType)) return 'tester';
  if (BUILD.test(agentType) || agentType === 'general-purpose' || agentType === 'claude') return 'developer';
  return 'guest';
}

export class Office {
  constructor({ root, config, limitsFile }) {
    Object.assign(this, { root, config, limitsFile, files: new Map(), meta: new Map(), watcher: null, busy: null });
  }
  async scan() {
    let entries = [];
    try { entries = await readdir(this.root, { recursive: true, withFileTypes: true }); } catch { return; }
    const live = new Set();
    for (const e of entries) {
      if (!e.isFile() || !e.name.endsWith('.jsonl')) continue;
      const file = path.join(e.parentPath, e.name), parts = path.relative(this.root, file).split(path.sep);
      const sub = parts.includes('subagents');
      if (sub ? !e.name.startsWith('agent-') : parts.length !== 2) continue;
      live.add(file);
      let t = this.files.get(file);
      if (!t) { t = new Transcript(file); t.sub = sub; t.session = sub ? parts[1] : e.name.slice(0, -6); this.files.set(file, t); }
      try { await t.update(); } catch { /* removed or locked: next change retries */ }
      if (sub && !this.meta.has(file)) {
        try { this.meta.set(file, JSON.parse(await readFile(file.replace(/\.jsonl$/, '.meta.json'), 'utf8'))); } catch { /* not written yet */ }
      }
    }
    for (const f of this.files.keys()) if (!live.has(f)) { this.files.delete(f); this.meta.delete(f); }
  }
  refresh() { return this.busy ??= this.scan().finally(() => { this.busy = null; }); }
  roomOf(cwd) {
    const parts = (cwd ?? '').split(/[\\/]/);
    return this.config.rooms.find(r => r.folders.some(f => parts.includes(f)));
  }
  async limits(now = Date.now()) {
    let d; try { d = JSON.parse(await readFile(this.limitsFile, 'utf8')); } catch { return null; }
    const pick = w => w && Number.isFinite(w.used_percentage) && w.resets_at * 1000 > now
      ? { used: w.used_percentage, resetsAt: w.resets_at * 1000 } : null;
    const out = { fiveHour: pick(d.five_hour), week: pick(d.seven_day) };
    return out.fiveHour || out.week ? out : null; // nothing real to show: the meter stays hidden
  }
  async snapshot(now = Date.now()) {
    const rooms = this.config.rooms.map(({ id, name, color, lead }) => ({ id, name, color, lead, agents: [] }));
    const cwdBySession = new Map();
    for (const t of this.files.values()) if (!t.sub) cwdBySession.set(t.session, t.cwd);
    for (const [file, t] of this.files) {
      const room = this.roomOf(cwdBySession.get(t.session) ?? t.cwd);
      if (!room) continue;
      const meta = this.meta.get(file), v = t.view(now);
      rooms.find(r => r.id === room.id).agents.push({ id: path.basename(file, '.jsonl'), session: t.session,
        role: t.sub ? roleOf(meta) : 'lead', kind: meta?.agentType ?? null, ...v, title: t.sub ? meta?.description ?? null : v.title });
    }
    for (const r of rooms) r.agents.sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
    return { at: now, owner: this.config.owner, rooms, limits: await this.limits(now) };
  }
  start(onChange) {
    if (this.watcher) return;
    let timer, again = false;
    const run = async () => {
      timer = null;
      if (this.busy) { again = true; await this.busy; }
      await this.refresh(); onChange();
      if (again) { again = false; fire(); }
    };
    const fire = () => { timer ??= setTimeout(run, 150); };
    try { this.watcher = watch(this.root, { recursive: true }, fire); this.watcher.on('error', () => this.stop()); }
    catch { this.watcher = null; }
  }
  stop() { this.watcher?.close(); this.watcher = null; }
}
