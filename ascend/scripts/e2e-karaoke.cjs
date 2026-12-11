// Karaoke captions (04.12.2026): the current sentence lights up word by word with the voice, and everything moves
// together: ±15 s, seeking, and dragging the bar back (the captions follow the finger before the audio jumps).
// Run against `npm run preview` (' + (process.env.BASE || 'http://localhost:4173') + ').
const { chromium } = require('playwright')
let fails = 0
const ok = (c, m) => (console.log((c ? 'PASS ' : 'FAIL ') + m), c || fails++)
const ID = process.env.TRACK || 'thinking-fast-and-slow-1'
;(async () => {
  const b = await chromium.launch({ channel: process.env.PW_CHANNEL, args: ['--autoplay-policy=no-user-gesture-required'] })
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); sessionStorage.setItem('hamasa:quiet', '1') } catch {} })
  await p.addInitScript((v) => localStorage.getItem('ascend:v1') || localStorage.setItem('ascend:v1', JSON.stringify({ onboarded: true, goals: [], dailyGoalMin: 10, name: '', narrator: v, settings: { rate: 1, autoContinue: true, skip: 15 } })), process.env.VOICE || 'hila')
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.goto('' + (process.env.BASE || 'http://localhost:4173') + '/'); await p.waitForTimeout(1200)
  await p.evaluate((id) => window.__ascend.load(id, { autoplay: true, from: 60 }), ID)
  await p.waitForTimeout(1500)
  await p.locator('button[aria-label^="פתח נגן"]').first().click(); await p.waitForTimeout(900)
  await p.locator('button[aria-label="כתוביות"]').first().click(); await p.waitForTimeout(900)
  // what the voice says now, according to the saved sentence and word times
  const truth = (t) => p.evaluate(async ({ id, t }) => {
    const s = window.__ascend.player.get()
    const src = window.__ascend.audio().src.replace(/\.(mp3|m4a).*$/, '.json')
    const tr = (await (await fetch(src)).json()).tracks[id]
    let seg = 0; while (seg + 1 < tr.s.length && tr.s[seg + 1] <= t + 0.03) seg++
    let w = -1; const ws = tr.w?.[seg] || []; while (w + 1 < ws.length && ws[w + 1] <= t - tr.s[seg] + 0.04) w++
    return { seg, w, hasWords: !!tr.w, n: s.segments.length }
  }, { id: ID, t })
  const shown = () => p.evaluate(() => {
    const now = document.querySelector('.np2__lyrics .is-now'); const all = [...document.querySelectorAll('.np2__lyrics button')]
    const r = now?.getBoundingClientRect(); const words = now ? [...now.querySelectorAll('.wd')] : []
    return { line: all.indexOf(now), word: words.findIndex((x) => x.classList.contains('is-word')), inView: !!r && r.top > 40 && r.bottom < innerHeight - 150, clock: window.__ascend.clock(), time: document.querySelector('.np2__times span')?.textContent }
  })
  const check = async (label) => {
    const s = await shown(); const t = await truth(s.clock)
    ok(t.hasWords, `${label}: word times exist for this chapter`)
    ok(s.line === t.seg && s.inView, `${label}: the lit sentence is the one being said and is on screen (${s.line} = ${t.seg})`)
    ok(Math.abs(s.word - t.w) <= 1, `${label}: the lit word matches the voice (${s.word} ≈ ${t.w})`)
  }
  await p.waitForTimeout(1200); await check('playing')
  await p.evaluate(() => window.__ascend.skip(-15)); await p.waitForTimeout(600); await check('back 15 s')
  await p.evaluate(() => window.__ascend.skip(15)); await p.waitForTimeout(600); await check('forward 15 s')
  await p.evaluate(() => window.__ascend.seek(30)); await p.waitForTimeout(600); await check('seek to 0:30')
  // drag the bar back: the captions follow the finger before release
  const box = await p.getByRole('slider', { name: 'מיקום בפרק' }).boundingBox()
  const y = box.y + box.height / 2, x0 = box.x + box.width * 0.5, x1 = box.x + box.width * 0.9
  await p.mouse.move(x0, y); await p.mouse.down()
  let follows = 0, steps = 6, prev = Infinity
  for (let i = 1; i <= steps; i++) {
    await p.mouse.move(x0 + ((x1 - x0) * i) / steps, y); await p.waitForTimeout(90)
    const s = await shown()
    if (s.inView && s.line <= prev) follows++
    prev = s.line
  }
  await p.mouse.up(); await p.waitForTimeout(700)
  ok(follows === steps, `dragging back: the captions move back with the finger at every step (${follows}/${steps})`)
  await check('after release')
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs[0] : ''))
  await b.close()
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0)
})()
