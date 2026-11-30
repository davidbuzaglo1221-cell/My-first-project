// The full player: a real round handle on the scrubber, seeking and skipping land on the right second and the right sentence,
// and the lit sentence is the one being spoken, at the moment it starts.
const { chromium } = require('playwright')
let fails = 0
const ok = (c, m) => (console.log((c ? 'PASS ' : 'FAIL ') + m), c || fails++)
;(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true })
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); sessionStorage.setItem('hamasa:quiet', '1') } catch {} })
  await p.addInitScript(() => localStorage.getItem('ascend:v1') || localStorage.setItem('ascend:v1', JSON.stringify({ onboarded: true, goals: [], dailyGoalMin: 10, name: '', settings: { rate: 1, autoContinue: true, skip: 15 } })))
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.goto('http://localhost:4173/#/book/atomic-habits'); await p.waitForTimeout(800)
  const st = () => p.evaluate(() => { const s = window.__ascend.player.get(); const a = document.querySelector('audio'); return { pos: s.position, seg: s.segment, n: s.segments.length, status: s.status, line: document.querySelector('.np2__line span')?.textContent, seg0: s.segments[s.segment] } })
  await p.evaluate(() => window.__ascend.load('atomic-habits-2', { autoplay: true, from: 0 }))
  await p.waitForTimeout(1500)
  await p.locator('.mini2__open').first().click()
  await p.waitForTimeout(900)
  const knob = p.locator('.scrub__knob')
  const kb = await knob.boundingBox()
  ok(kb && kb.width >= 14 && kb.height >= 14, 'scrubber: a round handle you can see (' + (kb ? Math.round(kb.width) : 0) + 'px)')
  // the sentence on screen lights up when its first sound plays: record every frame for 6 s on the audio clock
  const sync = await p.evaluate(async () => {
    const meta = await (await fetch('audio/hila/atomic-habits.json')).json()
    const tr = meta.tracks['atomic-habits-2']
    const a = document.querySelector('audio') || [...document.querySelectorAll('*')].find((e) => e.tagName === 'AUDIO')
    const audioEl = a || window.__ascend.player.audio
    const changes = []; let last = window.__ascend.player.get().segment
    const t0 = performance.now()
    await new Promise((res) => { const f = () => { const s = window.__ascend.player.get(); if (s.segment !== last) { changes.push([window.__ascend.clock(), s.segment]); last = s.segment } performance.now() - t0 < 9000 ? requestAnimationFrame(f) : res() }; requestAnimationFrame(f) })
    return changes.map(([pos, i]) => +(pos - tr.s[i]).toFixed(3))
  })
  console.log('   lag of each new sentence (s):', JSON.stringify(sync))
  ok(sync.length >= 2 && sync.every((d) => d > -0.08 && d < 0.3), 'captions: each sentence lights up with its sound (' + sync.length + ' changes)')
  // seek while paused: the sentence moves with it
  await p.evaluate(() => window.__ascend.pause())
  await p.evaluate(() => window.__ascend.seek(60, false)); await p.waitForTimeout(300)
  const a1 = await st()
  ok(Math.abs(a1.pos - 60) < 0.3 && a1.seg > 0 && a1.status !== 'playing', 'seek while paused lands on 1:00 and lights that sentence (seg ' + a1.seg + ')')
  const audioAt = await p.evaluate(() => document.querySelector('audio') ? null : null)
  // skip back 15 seconds
  await p.evaluate(() => window.__ascend.skip(-15)); await p.waitForTimeout(300)
  const a2 = await st()
  ok(Math.abs(a2.pos - 45) < 0.3 && a2.seg <= a1.seg, 'back 15 lands on 0:45 (' + a2.pos.toFixed(2) + ')')
  // play from there: time continues from 0:45, not from somewhere else
  await p.evaluate(() => window.__ascend.play()); await p.waitForTimeout(1500)
  const a3 = await st()
  ok(a3.pos > 45.5 && a3.pos < 48, 'playing again continues from 0:45 (' + a3.pos.toFixed(2) + ')')
  // drag the handle on the bar: right to left, release to jump
  const bar = await p.locator('.scrub').boundingBox()
  const dur = await p.evaluate(() => window.__ascend.player.get().duration)
  await p.mouse.move(bar.x + bar.width * 0.9, bar.y + bar.height / 2); await p.mouse.down()
  await p.mouse.move(bar.x + bar.width * 0.5, bar.y + bar.height / 2, { steps: 8 })
  const big = await knob.boundingBox()
  ok(big.width > kb.width + 3, 'the handle grows while held')
  await p.mouse.up(); await p.waitForTimeout(400)
  const a4 = await st()
  ok(Math.abs(a4.pos - dur * 0.5) < dur * 0.03, 'releasing jumps to the middle (' + a4.pos.toFixed(1) + ' of ' + dur.toFixed(1) + ')')
  // a tap anywhere on the bar jumps there too
  await p.mouse.click(bar.x + bar.width * 0.75, bar.y + bar.height / 2); await p.waitForTimeout(400)
  const a5 = await st()
  ok(Math.abs(a5.pos - dur * 0.25) < dur * 0.03, 'a tap on the bar jumps there (' + a5.pos.toFixed(1) + ')')
  // the place survives closing the app
  await p.evaluate(() => window.__ascend.pause()); await p.waitForTimeout(300)
  const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('ascend:v1')).progress?.['atomic-habits-2']?.pos)
  ok(saved != null && Math.abs(saved - a5.pos) < 2, 'the place is saved (' + saved?.toFixed?.(1) + ')')
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' / '))
  await b.close()
  process.exit(fails ? 1 : 0)
})()
