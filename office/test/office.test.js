import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, appendFile, readFile, stat } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { Transcript } from '../lib/transcript.js';
import { Office, roleOf } from '../lib/office.js';
import { createServer } from '../server.js';

const T0 = Date.now() - 60_000, iso = s => new Date(T0 + s * 1000).toISOString();
const user = (s, content) => ({ type: 'user', cwd: '/Users/d/barber-business', timestamp: iso(s), message: { content } });
const asst = (s, id, content, stop = 'tool_use') => ({ type: 'assistant', cwd: '/Users/d/barber-business', timestamp: iso(s),
  message: { id, stop_reason: stop, content, usage: { input_tokens: 10, output_tokens: 5 } } });
const tool = (id, name, input = {}) => ({ type: 'tool_use', id, name, input });
const done = id => [{ type: 'tool_result', tool_use_id: id, content: 'SECRET-RESULT' }];
const lines = (...r) => r.map(x => JSON.stringify(x) + '\n').join('');
const feed = (...r) => { const t = new Transcript('x'); t.feed(Buffer.from(lines(...r))); return t; };
const now = T0 + 30_000;

test('working, then idle when the turn ends', () => {
  const t = feed(user(0, 'hi'), asst(5, 'a', [tool('1', 'Bash')]));
  assert.equal(t.view(now).state, 'working'); assert.equal(t.view(now).activity, 'מריץ פקודה');
  t.feed(Buffer.from(lines(user(8, done('1')), asst(10, 'b', [{ type: 'text', text: 'ok' }], 'end_turn'))));
  assert.equal(t.view(now).state, 'idle'); assert.equal(t.view(now).workMs, 10_000);
});
test('usage of one message split over rows counts once', () => {
  assert.equal(feed(user(0, 'x'), asst(1, 'a', [{ type: 'thinking' }]), asst(2, 'a', [tool('1', 'Read')])).tokens().output, 5);
});
test('question waits for the person, and waiting is not work time', () => {
  const t = feed(user(0, 'x'), asst(2, 'a', [tool('1', 'AskUserQuestion', { questions: [{ question: 'איזה צבע?' }] })]));
  assert.equal(t.view(now).question, 'איזה צבע?'); assert.equal(t.view(now + 9e7).state, 'waiting');
  t.feed(Buffer.from(lines(user(50, done('1')))));
  assert.equal(t.view(T0 + 51_000).state, 'working'); assert.equal(t.workMs, 2000);
});
test('a dead session stops counting as working', () => {
  assert.equal(feed(user(0, 'x'), asst(1, 'a', [tool('1', 'Bash')])).view(T0 + 20 * 60_000).state, 'idle');
});
test('Hebrew split mid-letter between reads', () => {
  const t = new Transcript('x'), b = Buffer.from(lines({ type: 'ai-title', aiTitle: 'שלום' })), i = b.indexOf(0xd7) + 1;
  t.feed(b.subarray(0, i)); t.feed(b.subarray(i)); assert.equal(t.title, 'שלום');
});
test('roles follow the task description', () => {
  assert.equal(roleOf({ agentType: 'general-purpose', description: 'בדיקת הדף בטלפון' }), 'tester');
  assert.equal(roleOf({ agentType: 'product-builder' }), 'developer');
  assert.equal(roleOf({ agentType: 'qa-security' }), 'tester');
  assert.equal(roleOf({ agentType: 'marketer', description: 'תוכנית תוכן' }), 'guest');
});
test('deepest folder decides the room', () => {
  const o = new Office({ root: '/', config: { rooms: [{ id: 'sys', folders: ['My-first-project'] }, { id: 'fit', folders: ['My-first-project/web'] }] } });
  assert.equal(o.roomOf('/Users/d/my-first-project/web/src').id, 'fit'); assert.equal(o.roomOf('/Users/d/My-first-project').id, 'sys');
  assert.equal(o.roomOf('/Users/d/web'), null); assert.equal(o.roomOf(null), null);
});
test('a conversation that moved belongs to the folder holding its log', () => {
  const t = new Transcript('x'); t.folder = '-Users-d-AI-VIDEO-STUDIO';
  t.feed(Buffer.from(lines({ cwd: '/Users/d/scratch-1' }, { cwd: '/Users/d/AI-VIDEO-STUDIO' }, { cwd: '/Users/d/AI-VIDEO-STUDIO/out' }, { cwd: '/Users/d/scratch-1' })));
  assert.equal(t.cwd, '/Users/d/AI-VIDEO-STUDIO');
});
test('status line stores only usage, and stays quiet without it', async () => {
  const dir = await mkdtemp(path.join(os.tmpdir(), 'sl-')); await writeFile(path.join(dir, 's.mjs'), await readFile(new URL('../statusline.mjs', import.meta.url)));
  const run = input => execFileSync(process.execPath, [path.join(dir, 's.mjs')], { input: JSON.stringify(input), encoding: 'utf8' }).trim();
  assert.equal(run({ model: {} }), ''); await assert.rejects(stat(path.join(dir, '.data')));
  assert.equal(run({ cwd: '/secret', rate_limits: { five_hour: { used_percentage: 23.5, resets_at: 9e9 } } }), 'חמש שעות 24%');
  assert.deepEqual(JSON.parse(await readFile(path.join(dir, '.data', 'limits.json'), 'utf8')), { five_hour: { used_percentage: 23.5, resets_at: 9e9 } });
});
test('live server: updates on change, stays local, leaks no text, leaves logs untouched', async () => {
  const root = await mkdtemp(path.join(os.tmpdir(), 'office-')), proj = path.join(root, '-Users-d-barber-business'), subs = path.join(proj, 's1', 'subagents');
  await mkdir(subs, { recursive: true });
  const main = path.join(proj, 's1.jsonl'), limitsFile = path.join(root, 'limits.json');
  await writeFile(main, lines(user(0, 'SECRET-PROMPT'), asst(1, 'a', [tool('1', 'Bash', { command: 'SECRET-CMD' })])));
  await writeFile(path.join(subs, 'agent-a1.jsonl'), lines(user(1, 'SECRET-TASK')));
  await writeFile(path.join(subs, 'agent-a1.meta.json'), JSON.stringify({ agentType: 'qa-security', description: 'בדיקה' }));
  const office = new Office({ root, limitsFile, config: { owner: 'ד', rooms: [{ id: 'barber', name: 'המספרה', color: '#000', folders: ['barber-business'], people: { lead: ['אורי', 'm', 'x'] } }] } });
  const srv = createServer(office); await new Promise(r => srv.listen(0, '127.0.0.1', r)); const { port } = srv.address();
  const get = (p, headers) => new Promise((ok, no) => http.get({ port, host: '127.0.0.1', path: p, headers }, ok).on('error', no));
  assert.equal((await get('/events', { host: 'evil.example' })).statusCode, 403);
  assert.equal((await get('/..%2fconfig.json')).statusCode, 403);
  assert.equal((await get('/three/..%2f..%2fconfig.json')).statusCode, 403);
  assert.equal((await get('/three/build/three.module.js')).statusCode, 200);
  assert.equal(office.watcher, null);
  const res = await get('/events'); let raw = ''; res.setEncoding('utf8'); res.on('data', d => raw += d);
  const wait = async f => { for (let i = 0; i < 60; i++) { if (f()) return; await new Promise(r => setTimeout(r, 50)); } assert.fail('timeout: ' + raw); };
  const last = () => JSON.parse(raw.trim().split('\n\n').at(-1).slice(6));
  await wait(() => raw.endsWith('\n\n'));
  assert.equal(last().limits, null);
  assert.deepEqual(last().rooms[0].people.map(a => [a.role, a.state]), [['lead', 'working'], ['developer', 'idle'], ['tester', 'working'], ['guest', 'idle']]);
  assert.equal(last().rooms[0].people[2].tasks[0].title, 'בדיקה');
  await appendFile(main, lines(user(5, done('1')), asst(6, 'b', [{ type: 'text', text: 'SECRET-ANSWER' }], 'end_turn')));
  const before = await stat(main);
  await wait(() => raw.endsWith('\n\n') && last().rooms[0].people[0].state === 'idle');
  assert.ok(!raw.includes('SECRET')); assert.equal((await stat(main)).mtimeMs, before.mtimeMs); assert.ok((await readFile(main)).length);
  res.destroy(); await wait(() => office.watcher === null); srv.close();
  await writeFile(limitsFile, JSON.stringify({ five_hour: { used_percentage: 20, resets_at: 1 }, seven_day: { used_percentage: 40, resets_at: 9e9 } }));
  const l = await office.limits(); assert.equal(l.fiveHour, null); assert.equal(l.week.used, 40);
});
