// The sender (GitHub Actions). Keeps its own VAPID key and the subscriber list in a private state folder (restored from
// the Actions cache), picks up new subscriptions from the relay topic, sends the message of the day at each subscriber's
// chosen hours and personal reminders at their time. It checks once a minute for LOOP_MIN minutes: GitHub starts a
// */5 schedule only a few times a day, so a single check per run missed almost every message (22.12.2026).
// Usage: node scripts/push/send.mjs [--test]   (state dir: PUSH_STATE, default .push-state; LOOP_MIN default 0 = one check)
import { build } from 'esbuild'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import webpush from 'web-push'
import { createDecipheriv, createECDH } from 'node:crypto'
import { dailyDue, isPushEndpoint, reminderDue } from './due.mjs'

const STATE = process.env.PUSH_STATE || '.push-state'
// The same list as RELAYS in src/lib/push.ts.
const RELAYS = (process.env.PUSH_RELAY || 'https://ntfy.envs.net/hamasa-b6yabftyvx7gkkn2chriyk,https://ntfy.hostux.net/hamasa-b6yabftyvx7gkkn2chriyk').split(',')
const TEST = process.argv.includes('--test')
const END = Date.now() + (TEST ? 0 : Number(process.env.LOOP_MIN || 0)) * 60000
mkdirSync(STATE, { recursive: true })
const read = (f, d) => (existsSync(`${STATE}/${f}`) ? JSON.parse(readFileSync(`${STATE}/${f}`, 'utf8')) : d)
const write = (f, v) => writeFileSync(`${STATE}/${f}`, JSON.stringify(v, null, 1))

// 1. The key: created once, kept private in the state folder; only the public half is published with the app.
let keys = read('vapid.json', null)
if (!keys) {
  keys = webpush.generateVAPIDKeys(); write('vapid.json', keys)
  console.log('created a new VAPID key')
}
mkdirSync('public/push', { recursive: true })
const pub = JSON.stringify({ publicKey: keys.publicKey }) + '\n'
if (!existsSync('public/push/vapid.json') || readFileSync('public/push/vapid.json', 'utf8') !== pub) {
  writeFileSync('public/push/vapid.json', pub); console.log('PUBLIC_KEY_CHANGED')
}
// 1b. The reminders key: the app encrypts each person's reminders to it, so their task text never travels in the clear.
let rk = read('remind.json', null)
if (!rk) {
  const ec = createECDH('prime256v1'); ec.generateKeys()
  rk = { pub: ec.getPublicKey('base64'), priv: ec.getPrivateKey('base64') }; write('remind.json', rk)
  console.log('created a new reminders key')
}
const rpub = JSON.stringify({ publicKey: rk.pub }) + '\n'
if (!existsSync('public/push/remind.json') || readFileSync('public/push/remind.json', 'utf8') !== rpub) {
  writeFileSync('public/push/remind.json', rpub); console.log('PUBLIC_KEY_CHANGED')
}
const decrypt = (m) => {
  const ec = createECDH('prime256v1'); ec.setPrivateKey(Buffer.from(rk.priv, 'base64'))
  const key = ec.computeSecret(Buffer.from(m.epk, 'base64'))
  const raw = Buffer.from(m.ct, 'base64')
  const d = createDecipheriv('aes-256-gcm', key, Buffer.from(m.iv, 'base64'))
  d.setAuthTag(raw.subarray(raw.length - 16))
  return JSON.parse(Buffer.concat([d.update(raw.subarray(0, raw.length - 16)), d.final()]).toString('utf8'))
}
webpush.setVapidDetails('https://davidbuzaglo1221-cell.github.io/My-first-project/', keys.publicKey, keys.privateKey)

// 2. Today's messages, from the same content the app shows.
const out = await build({ entryPoints: ['src/content/nudges.ts'], bundle: true, format: 'esm', write: false, platform: 'node', loader: { '.json': 'json' } })
const { morningNudge, eveningNudge } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'))

const subs = read('subs.json', {})
const rems = read('rems.json', {})
for (const all of [subs, rems]) for (const ep of Object.keys(all)) if (!isPushEndpoint(ep)) delete all[ep]
const local = (tz, now) => {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' }).formatToParts(now).map((x) => [x.type, x.value]))
  return { day: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), date: new Date(Number(p.year), Number(p.month) - 1, Number(p.day)) }
}
/** Sends one push. true = delivered to the push service, or refused for good (no point in trying again next minute). */
async function push(ep, data, options) {
  try {
    await webpush.sendNotification(subs[ep].sub, JSON.stringify(data), { timeout: 20000, ...options })
    count.sent++
    return true
  } catch (e) {
    if (e.statusCode === 404 || e.statusCode === 410) { delete subs[ep]; delete rems[ep]; count.gone++; return true }
    console.log('send failed', e.statusCode || e.message)
    return e.statusCode >= 400 && e.statusCode < 500 && e.statusCode !== 429
  }
}
let count
const since = {}

async function pass(now) {
  count = { sent: 0, gone: 0, fresh: 0 }
  // 3. New subscribers and reminder lists from the relay (it keeps messages for 12 hours).
  for (const relay of RELAYS) {
    try {
      const r = await fetch(`${relay}/json?poll=1&since=${since[relay] ?? 'all'}`, { signal: AbortSignal.timeout(20000) })
      if (!r.ok) throw new Error(`relay ${r.status}`)
      for (const line of (await r.text()).split('\n').filter(Boolean)) {
        try {
          const m = JSON.parse(line); if (m.event !== 'message') continue
          since[relay] = m.id
          const v = JSON.parse(m.message)
          // Reminder lists: the newest list per device replaces the older one.
          if (v?.rem && isPushEndpoint(v.ep)) {
            const prev = rems[v.ep]
            if (!prev || (prev.t ?? 0) < m.time) {
              try { rems[v.ep] = { list: decrypt(v), t: m.time, sent: prev?.sent ?? {} }; count.fresh++ } catch { console.log('reminder list unreadable') }
            }
            continue
          }
          const ep = v?.sub?.endpoint
          if (!isPushEndpoint(ep) || !v.sub.keys?.p256dh || !v.sub.keys?.auth) continue
          const prev = subs[ep]
          if (prev && (prev.t ?? 0) >= m.time) continue
          subs[ep] = { sub: v.sub, hours: (v.hours ?? [9, 21]).slice(0, 3), tz: v.tz || 'Asia/Jerusalem', sent: prev?.sent ?? {}, t: m.time }
          count.fresh++
          // Just switched on by a tap: answer right away, so the person sees that messages really arrive.
          if (v.hello && now.getTime() / 1000 - m.time < 1800) await push(ep, { title: 'ההודעות מחוברות', body: 'זו הודעה אמיתית מהשרת. מכאן הן יגיעו בשעות שבחרת.', url: './', tag: 'welcome' }, { TTL: 3600, urgency: 'high' })
        } catch (e) { console.log('relay message skipped:', e.message) }
      }
    } catch (e) { console.log('relay unavailable:', new URL(relay).host, e.message) }
  }

  // 4. The message of the day.
  for (const [ep, s] of Object.entries(subs)) {
    const L = local(s.tz, now)
    for (const [slot, hour] of s.hours.entries()) {
      if (!subs[ep] || !(TEST ? slot === 0 : dailyDue(hour, L, s.sent[slot]))) continue
      const n = slot === 0 ? morningNudge(L.date) : eveningNudge(L.date)
      const ok = await push(ep, { title: TEST ? 'בדיקה: ' + n.title : n.title, body: n.body, url: n.url, tag: `daily-${slot}` }, { TTL: 6 * 3600, urgency: 'normal' })
      if (ok && !TEST) s.sent[slot] = L.day
    }
  }

  // 5. Reminders the person set on their own tasks: once each.
  let reminded = 0
  const nowMs = now.getTime()
  for (const [ep, r] of Object.entries(rems)) {
    for (const x of r.list ?? []) {
      const key = `${x.id}@${x.at}`
      if (!subs[ep] || !reminderDue(x.at, nowMs, r.sent[key])) continue
      if (await push(ep, { title: x.title || (x.time ? `תזכורת · ${x.time}` : 'תזכורת'), body: x.text, url: x.url || '#/mastery/day', tag: `rem-${x.id}` }, { TTL: 3600, urgency: 'high' })) { r.sent[key] = nowMs; reminded++ }
    }
    for (const k of Object.keys(r.sent)) if (r.sent[k] < nowMs - 3 * 86400000) delete r.sent[k]
  }
  write('rems.json', rems)
  write('subs.json', subs)
  return { ...count, reminded }
}

for (let first = true; ; first = false) {
  const c = await pass(process.env.PUSH_NOW ? new Date(process.env.PUSH_NOW) : new Date())
  if (first || c.sent || c.gone || c.fresh) console.log(`${new Date().toISOString()} subscribers ${Object.keys(subs).length}, sent ${c.sent} (reminders ${c.reminded}), removed ${c.gone}, registrations and lists ${c.fresh}`)
  if (Date.now() + 60000 > END) break
  await new Promise((r) => setTimeout(r, 60000))
}
