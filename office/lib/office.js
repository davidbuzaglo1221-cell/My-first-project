import { readdir, readFile } from 'node:fs/promises';
import { watch } from 'node:fs';
import path from 'node:path';
import { Transcript } from './transcript.js';

const TEST = /\b(qa|test\w*|review\w*|verif\w*|audit\w*|check\w*)\b|בודק|בדיק|ביקורת/i;
const BUILD = /\b(build\w*|develop\w*|implement\w*|fix\w*|code|engineer)\b|מפתח|בני|לבנות|תיקון/i;
const RANK = { waiting: 0, working: 1, idle: 2 };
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
    const live = new Set(), slug = x => x.toLowerCase().replace(/[^a-z0-9]/g, '-'), wanted = this.config.rooms.flatMap(r => r.folders.map(slug));
    for (const e of entries) {
      if (!e.isFile() || !e.name.endsWith('.jsonl')) continue;
      const file = path.join(e.parentPath, e.name), parts = path.relative(this.root, file).split(path.sep);
      if (!wanted.some(w => slug(parts[0]).includes(w))) continue; // never read logs of folders that have no room
      const sub = parts.includes('subagents');
      if (sub ? !e.name.startsWith('agent-') : parts.length !== 2) continue;
      live.add(file);
      let t = this.files.get(file);
      if (!t) { t = new Transcript(file); t.sub = sub; t.folder = parts[0]; t.session = sub ? parts[1] : e.name.slice(0, -6); this.files.set(file, t); }
      try { await t.update(); } catch { /* removed or locked: next change retries */ }
      if (sub && !this.meta.has(file)) {
        try { this.meta.set(file, JSON.parse(await readFile(file.replace(/\.jsonl$/, '.meta.json'), 'utf8'))); } catch { /* not written yet */ }
      }
    }
    for (const f of this.files.keys()) if (!live.has(f)) { this.files.delete(f); this.meta.delete(f); }
  }
  refresh() { return this.busy ??= this.scan().finally(() => { this.busy = null; }); }
  /** The deepest matching folder wins, so a sub-project beats the repository around it. */
  roomOf(cwd) {
    const parts = (cwd ?? '').toLowerCase().split(/[\\/]/); let best = null, depth = -1;
    for (const r of this.config.rooms) for (const f of r.folders) {
      const want = f.toLowerCase().split('/');
      for (let i = parts.length - want.length; i >= 0; i--) if (want.every((w, k) => parts[i + k] === w)) { if (i + want.length > depth) { best = r; depth = i + want.length; } break; }
    }
    return best;
  }
  async limits(now = Date.now()) {
    let d; try { d = JSON.parse(await readFile(this.limitsFile, 'utf8')); } catch { return null; }
    const pick = w => w && Number.isFinite(w.used_percentage) && w.resets_at * 1000 > now
      ? { used: w.used_percentage, resetsAt: w.resets_at * 1000 } : null;
    const out = { fiveHour: pick(d.five_hour), week: pick(d.seven_day) };
    return out.fiveHour || out.week ? out : null; // nothing real to show: the meter stays hidden
  }
  async snapshot(now = Date.now()) {
    const cwd = new Map(), groups = new Map();
    for (const t of this.files.values()) if (!t.sub) cwd.set(t.session, t.cwd);
    for (const [file, t] of this.files) {
      const room = this.roomOf(cwd.get(t.session) ?? t.cwd);
      if (!room) continue;
      const meta = this.meta.get(file), role = t.sub ? roleOf(meta) : 'lead', v = t.view(now), key = room.id + role;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ ...v, title: t.sub ? meta?.description ?? null : v.title });
    }
    const rooms = this.config.rooms.map(r => ({ id: r.id, name: r.name, color: r.color,
      people: ['lead', 'developer', 'tester', 'guest'].map(role => this.person(r, role, groups.get(r.id + role) ?? [])) }));
    return { at: now, owner: this.config.owner, roles: this.config.roles, rooms, limits: await this.limits(now) };
  }
  /** One person stands for every conversation that had this role in the project. */
  person(room, role, logs) {
    logs.sort((a, b) => RANK[a.state] - RANK[b.state] || (b.lastAt ?? 0) - (a.lastAt ?? 0));
    const top = logs[0], tokens = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
    for (const l of logs) for (const k in tokens) tokens[k] += l.tokens[k];
    const [name, gender, model] = room.people[role] ?? ['אורח', 'm', null], byTime = [...logs].sort((a, b) => (b.lastAt ?? 0) - (a.lastAt ?? 0));
    return { id: `${room.id}-${role}`, role, name, gender, model, state: top?.state ?? 'idle', activity: top?.activity ?? null, title: top?.title ?? null,
      question: top?.question ?? null, since: top?.since ?? null, lastAt: byTime[0]?.lastAt ?? null, workMs: logs.reduce((n, l) => n + l.workMs, 0), tokens,
      running: logs.filter(l => l.state === 'working').length, skills: [...new Set(byTime.flatMap(l => l.skills))].slice(0, 12),
      tasks: byTime.filter(l => l.title).slice(0, 5).map(l => ({ title: l.title, at: l.lastAt, state: l.state })) };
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
