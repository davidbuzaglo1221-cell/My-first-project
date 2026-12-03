import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHmac } from 'node:crypto';
import { createAgent, emptyStore, detectIntent, LIMITS } from '../src/agent.js';
import { toCloudPayload, fromWebhook, validSignature } from '../src/whatsapp.js';
import { createServer } from '../src/server.js';

const config = JSON.parse(readFileSync(new URL('../config.json', import.meta.url), 'utf8'));
const OWNER = '972500000000';
const CLIENT = '972541234567';
// Sunday 06.12.2026, 09:00 in Israel
const NOW = () => new Date('2026-12-06T07:00:00Z');

const mk = () => createAgent({ ...config, ownerPhone: OWNER }, emptyStore(), { now: NOW });
const say = (a, t, extra = {}) => a.handle(CLIENT, { type: 'text', text: t, ...extra });
const tap = (a, id, from = CLIENT) => a.handle(from, { type: 'reply', id });
const LATIN_OR_BANG = /[!]|[\u{1F300}-\u{1FAFF}]/u;

function allText(msgs) {
  return msgs.flatMap((m) => [m.body, m.button, ...(m.buttons || []).map((b) => b.title), ...(m.rows || []).flatMap((r) => [r.title, r.description])]).filter(Boolean);
}

test('intents in natural Hebrew', () => {
  assert.equal(detectIntent('היי מה קורה'), 'greeting');
  assert.equal(detectIntent('כמה עולה תספורת?'), 'prices');
  assert.equal(detectIntent('יש תור למחר?'), 'book');
  assert.equal(detectIntent('עד מתי פתוח בשישי'), 'hours');
  assert.equal(detectIntent('איפה זה?'), 'location');
  assert.equal(detectIntent('אני צריך לבטל'), 'cancel');
  assert.equal(detectIntent('אפשר לדבר עם דוד'), 'human');
  assert.equal(detectIntent('אתה יודע לצבוע שיער בבלונד?'), 'unknown');
});

test('greeting shows the menu with the client first name', () => {
  const a = mk();
  const out = say(a, 'היי', { profileName: 'יוסי כהן' });
  assert.equal(out.length, 1);
  assert.equal(out[0].type, 'buttons');
  assert.match(out[0].body, /היי יוסי/);
  assert.equal(out[0].buttons.length, 3);
});

test('full booking: nothing is confirmed until David approves', () => {
  const a = mk();
  say(a, 'היי', { profileName: 'יוסי כהן' });
  let out = tap(a, 'menu:book');
  assert.equal(out[0].type, 'list');
  out = tap(a, 'svc:cut');
  assert.equal(out[0].type, 'list');
  assert.equal(out[0].rows[0].title, 'היום');
  out = tap(a, 'day:2026-12-07');
  const times = out[0].rows.map((r) => r.id);
  assert.ok(times.includes('time:10:00'));
  out = tap(a, 'time:10:00');
  assert.equal(out[0].type, 'buttons'); // which name?
  out = tap(a, 'name:יוסי');
  // client: "רשמתי", not "אושר"
  assert.equal(out[0].to, CLIENT);
  assert.match(out[0].body, /רשמתי/);
  assert.doesNotMatch(out[0].body, /אושר/);
  // David: approval buttons
  const ask = out.find((m) => m.to === OWNER);
  assert.ok(ask);
  assert.deepEqual(ask.buttons.map((b) => b.title), ['אשר', 'לא מתאים']);
  assert.match(ask.body, /יוסי · תספורת/);
  assert.match(ask.body, /054-1234567/);

  // the slot is held while waiting
  assert.ok(!a.freeSlots('2026-12-07', 'cut').includes('10:00'));

  const approveId = ask.buttons[0].id;
  out = tap(a, approveId, OWNER);
  const conf = out.find((m) => m.to === CLIENT);
  assert.match(conf.body, /התור אושר/);
  assert.match(conf.body, /מחר ב-10:00/);
  // tapping again doesn't send twice
  out = tap(a, approveId, OWNER);
  assert.equal(out.length, 1);
  assert.equal(out[0].to, OWNER);
});

test('David declines: the client is asked to pick another time and the slot is freed', () => {
  const a = mk();
  say(a, 'רוצה לקבוע תור', { profileName: 'דני' });
  tap(a, 'svc:beard');
  tap(a, 'day:2026-12-07');
  tap(a, 'time:12:00');
  const out1 = tap(a, 'name:דני');
  const ask = out1.find((m) => m.to === OWNER);
  const out = tap(a, ask.buttons[1].id, OWNER);
  const back = out.find((m) => m.to === CLIENT);
  assert.equal(back.type, 'list');
  assert.match(back.body, /זמן אחר/);
  assert.ok(a.freeSlots('2026-12-07', 'beard').includes('12:00'));
});

test('typing instead of tapping works: service, day and time in words', () => {
  const a = mk();
  say(a, 'אפשר תור?');
  say(a, 'תספורת וזקן');
  let out = say(a, 'מחר ב 5');
  // "ב 5" = 17:00
  assert.equal(out[0].type, 'text');
  assert.match(out[0].body, /שם/);
  out = say(a, 'משה לוי');
  assert.match(out[0].body, /תספורת וזקן, מחר ב-17:00/);
});

test('questions in the middle of booking are answered, then the step repeats', () => {
  const a = mk();
  say(a, 'תור');
  const out = say(a, 'כמה זה עולה?');
  assert.match(out[0].body, /80 ₪/);
  assert.equal(out[1].type, 'list');
});

test('unknown question goes to David with the exact words', () => {
  const a = mk();
  const out = say(a, 'אתה עושה צבע?', { profileName: 'רון' });
  const fwd = out.find((m) => m.to === OWNER);
  assert.match(fwd.body, /רון/);
  assert.match(fwd.body, /אתה עושה צבע/);
});

test('voice note goes to David', () => {
  const a = mk();
  const out = a.handle(CLIENT, { type: 'text', text: '', media: 'audio', profileName: 'אבי' });
  assert.ok(out.some((m) => m.to === OWNER && /הקלטה/.test(m.body)));
});

test('cancel an approved booking tells David and frees the slot', () => {
  const a = mk();
  say(a, 'תור', { profileName: 'טל' });
  tap(a, 'svc:cut'); tap(a, 'day:2026-12-08'); tap(a, 'time:15:00');
  const ask = tap(a, 'name:טל').find((m) => m.to === OWNER);
  tap(a, ask.buttons[0].id, OWNER);
  const out = say(a, 'אני צריך לבטל');
  assert.ok(out.some((m) => m.to === OWNER && /ביטול/.test(m.body)));
  assert.ok(a.freeSlots('2026-12-08', 'cut').includes('15:00'));
});

test('today: no slot earlier than one hour from now; Saturday is closed', () => {
  const a = mk();
  const today = a.freeSlots('2026-12-06', 'cut');
  assert.equal(today[0], '10:00'); // now is 09:00
  assert.deepEqual(a.freeSlots('2026-12-12', 'cut'), []); // Saturday
  assert.equal(a.freeSlots('2026-12-11', 'cut').at(-1), '13:00'); // Friday closes 14:00
});

test('long days page their hours (WhatsApp lists hold 10 rows)', () => {
  const a = mk();
  say(a, 'תור'); tap(a, 'svc:beard');
  const out = tap(a, 'day:2026-12-07');
  assert.equal(out[0].rows.length, 10);
  const more = out[0].rows.at(-1);
  assert.match(more.id, /^more:/);
  const out2 = tap(a, more.id);
  assert.notEqual(out2[0].rows[0].id, out[0].rows[0].id);
});

test('every message respects WhatsApp limits and the house voice', () => {
  const a = mk();
  const all = [];
  const run = (o) => { all.push(...o); return o; };
  run(say(a, 'היי', { profileName: 'יוסי' }));
  run(tap(a, 'menu:prices')); run(tap(a, 'menu:hours')); run(tap(a, 'menu:book'));
  run(tap(a, 'svc:cut_beard')); run(tap(a, 'day:2026-12-09')); run(tap(a, 'time:11:00'));
  const o = run(tap(a, 'name:יוסי'));
  run(tap(a, o.find((m) => m.to === OWNER).buttons[0].id, OWNER));
  run(say(a, 'משהו לא ברור'));
  for (const m of all) {
    if (m.buttons) {
      assert.ok(m.buttons.length <= LIMITS.buttons);
      m.buttons.forEach((b) => assert.ok(b.title.length <= LIMITS.buttonTitle, b.title));
    }
    if (m.rows) {
      assert.ok(m.rows.length <= LIMITS.rows);
      m.rows.forEach((r) => assert.ok(r.title.length <= LIMITS.rowTitle, r.title));
    }
    assert.doesNotThrow(() => toCloudPayload(m));
  }
  for (const t of allText(all)) assert.doesNotMatch(t, LATIN_OR_BANG, t);
});

test('webhook parsing and signatures', () => {
  const body = {
    entry: [{ changes: [{ value: {
      contacts: [{ wa_id: CLIENT, profile: { name: 'יוסי' } }],
      messages: [
        { from: CLIENT, id: 'a', type: 'text', text: { body: 'היי' } },
        { from: CLIENT, id: 'b', type: 'interactive', interactive: { type: 'list_reply', list_reply: { id: 'svc:cut', title: 'תספורת' } } },
        { from: CLIENT, id: 'c', type: 'audio', audio: {} },
      ],
    } }] }],
  };
  const got = fromWebhook(body);
  assert.equal(got.length, 3);
  assert.deepEqual(got[0].msg, { type: 'text', text: 'היי', profileName: 'יוסי' });
  assert.equal(got[1].msg.id, 'svc:cut');
  assert.equal(got[2].msg.media, 'audio');
  const raw = Buffer.from(JSON.stringify(body));
  const sig = `sha256=${createHmac('sha256', 's3').update(raw).digest('hex')}`;
  assert.ok(validSignature(raw, sig, 's3'));
  assert.ok(!validSignature(raw, sig, 'wrong'));
  assert.ok(!validSignature(raw, undefined, 's3'));
});

test('server: verification, signed webhook, replies sent, duplicates ignored', async () => {
  const sent = [];
  const env = { WA_VERIFY_TOKEN: 'v', WA_APP_SECRET: 's3', OWNER_PHONE: OWNER, WA_TOKEN: 't', WA_PHONE_NUMBER_ID: '1' };
  const srv = createServer({ config, env, sendImpl: async (p) => { sent.push(p); return {}; } });
  await new Promise((r) => srv.listen(0, r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  try {
    let r = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=v&hub.challenge=42`);
    assert.equal(r.status, 200); assert.equal(await r.text(), '42');
    r = await fetch(`${base}/webhook?hub.mode=subscribe&hub.verify_token=no&hub.challenge=42`);
    assert.equal(r.status, 403);

    const body = JSON.stringify({ entry: [{ changes: [{ value: { contacts: [{ wa_id: CLIENT, profile: { name: 'יוסי' } }], messages: [{ from: CLIENT, id: 'm1', type: 'text', text: { body: 'היי' } }] } }] }] });
    const sig = `sha256=${createHmac('sha256', 's3').update(body).digest('hex')}`;
    r = await fetch(`${base}/webhook`, { method: 'POST', body, headers: { 'x-hub-signature-256': 'sha256=00' } });
    assert.equal(r.status, 401);
    for (let i = 0; i < 2; i++) {
      r = await fetch(`${base}/webhook`, { method: 'POST', body, headers: { 'x-hub-signature-256': sig } });
      assert.equal(r.status, 200);
    }
    await new Promise((res) => setTimeout(res, 50));
    assert.equal(sent.length, 1);
    assert.equal(sent[0].to, CLIENT);
    assert.equal(sent[0].interactive.type, 'button');
  } finally { srv.close(); }
});
