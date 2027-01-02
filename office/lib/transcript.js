// Incremental, read-only reader for one Claude Code transcript (JSONL).
// Keeps numbers, task titles and a pending question. Never keeps other conversation text.
import { open, stat } from 'node:fs/promises';

const ASKING = new Set(['AskUserQuestion', 'ExitPlanMode']);
const MAX_GAP = 5 * 60_000;       // longer silences are not counted as work
export const STALE_TOOL = 15 * 60_000; // a tool may run this long without writing
export const STALE_TURN = 3 * 60_000;  // between steps the log should move faster

const ACTIVITY = {
  Bash: 'מריץ פקודה', Read: 'קורא קובץ', Grep: 'מחפש בקבצים', Glob: 'מחפש קבצים',
  Edit: 'עורך קובץ', Write: 'כותב קובץ', NotebookEdit: 'עורך מחברת',
  Agent: 'מחלק משימה לצוות', Task: 'מחלק משימה לצוות', Skill: 'מפעיל סקיל',
  WebSearch: 'מחפש ברשת', WebFetch: 'קורא דף ברשת', AskUserQuestion: 'מחכה לתשובה שלך',
  ExitPlanMode: 'מחכה לאישור התוכנית',
};

export class Transcript {
  constructor(file) {
    this.file = file; this.offset = 0; this.tail = Buffer.alloc(0); this.reset();
  }
  reset() {
    Object.assign(this, { cwd: null, title: null, open: new Map(), usage: new Map(), skills: new Set(),
      inTurn: false, turnStart: null, lastAt: null, workMs: 0, activity: null });
  }
  /** Reads only bytes added since the last call. Returns true if anything was read. */
  async update() {
    const { size } = await stat(this.file);
    if (size < this.offset) { this.offset = 0; this.tail = Buffer.alloc(0); this.reset(); }
    if (size === this.offset) return false;
    const fh = await open(this.file, 'r');
    try {
      const buf = Buffer.alloc(1 << 20);
      while (this.offset < size) {
        const { bytesRead } = await fh.read(buf, 0, Math.min(buf.length, size - this.offset), this.offset);
        if (!bytesRead) break;
        this.offset += bytesRead;
        this.feed(buf.subarray(0, bytesRead));
      }
    } finally { await fh.close(); }
    return true;
  }
  feed(chunk) {
    // Split on the newline byte, so a Hebrew letter cut between two reads stays whole.
    let data = Buffer.concat([this.tail, chunk]), nl;
    while ((nl = data.indexOf(10)) !== -1) {
      const line = data.subarray(0, nl).toString('utf8'); data = data.subarray(nl + 1);
      if (!line.trim()) continue;
      let row; try { row = JSON.parse(line); } catch { continue; }
      if (row && typeof row === 'object') this.apply(row);
    }
    this.tail = Buffer.from(data);
  }
  apply(r) {
    if (r.type === 'ai-title' && r.aiTitle) this.title = r.aiTitle;
    if (r.type === 'custom-title' && r.customTitle) this.title = r.customTitle;
    if (r.cwd && (!this.cwd || r.cwd.replace(/[^a-zA-Z0-9]/g, '-') === this.folder)) this.cwd = r.cwd; // a moved conversation belongs to the folder that holds its log
    if (r.type !== 'user' && r.type !== 'assistant') return;
    const at = Date.parse(r.timestamp);
    if (Number.isNaN(at)) return;
    // Time spent waiting for the person is not work.
    if (this.inTurn && this.lastAt && !this.question()) this.workMs += Math.max(0, Math.min(at - this.lastAt, MAX_GAP));
    this.lastAt = Math.max(at, this.lastAt ?? 0);
    const content = r.message?.content;
    const blocks = Array.isArray(content) ? content : [{ type: 'text', text: String(content ?? '') }];
    if (r.type === 'assistant') this.assistant(r, blocks, at); else this.user(r, blocks, at);
  }
  assistant(r, blocks, at) {
    const m = r.message ?? {};
    // One API message is written as several rows with the same usage: keyed by id, not summed.
    if (m.usage) this.usage.set(m.id ?? r.uuid, m.usage);
    if (!this.inTurn) { this.inTurn = true; this.turnStart = at; }
    for (const b of blocks) {
      if (b.type === 'thinking') this.activity = 'חושב';
      if (b.type === 'text') this.activity = 'כותב תשובה';
      if (b.type !== 'tool_use') continue;
      this.activity = ACTIVITY[b.name] ?? 'משתמש בכלי';
      if (b.name === 'Skill' && b.input?.skill) this.skills.add(b.input.skill);
      const q = b.name === 'AskUserQuestion' ? b.input?.questions?.map(x => x.question).filter(Boolean).join('\n') : null;
      this.open.set(b.id, { name: b.name, question: ASKING.has(b.name) ? (q || 'התוכנית מחכה לאישור שלך') : null });
    }
    if (['end_turn', 'stop_sequence', 'refusal'].includes(m.stop_reason) && !this.open.size) this.inTurn = false;
  }
  user(r, blocks, at) {
    const results = blocks.filter(b => b.type === 'tool_result');
    for (const b of results) this.open.delete(b.tool_use_id);
    if (blocks.some(b => b.type === 'text' && b.text?.startsWith('[Request interrupted'))) {
      this.inTurn = false; this.open.clear(); return;
    }
    if (results.length || r.isMeta) return;
    this.open.clear(); this.inTurn = true; this.turnStart = at; this.activity = 'חושב';
  }
  question() {
    for (const t of this.open.values()) if (t.question) return t.question;
    return null;
  }
  tokens() {
    const t = { input: 0, output: 0, cacheWrite: 0, cacheRead: 0 };
    for (const u of this.usage.values()) {
      t.input += u.input_tokens ?? 0; t.output += u.output_tokens ?? 0;
      t.cacheWrite += u.cache_creation_input_tokens ?? 0; t.cacheRead += u.cache_read_input_tokens ?? 0;
    }
    return t;
  }
  view(now = Date.now()) {
    const question = this.question();
    const quiet = now - (this.lastAt ?? 0);
    const alive = this.inTurn && quiet < (this.open.size ? STALE_TOOL : STALE_TURN);
    const state = question && this.inTurn ? 'waiting' : alive ? 'working' : 'idle';
    return { state, title: this.title, question: state === 'waiting' ? question : null,
      activity: state === 'idle' ? null : this.activity, since: state === 'working' ? this.turnStart : null,
      lastAt: this.lastAt, workMs: this.workMs, tokens: this.tokens(), skills: [...this.skills] };
  }
}
