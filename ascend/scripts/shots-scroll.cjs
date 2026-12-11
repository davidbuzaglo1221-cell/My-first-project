const { chromium } = require('playwright')
const OUT = process.argv[2]
const routes = process.argv[3].split(',').map((x) => x.split(':'))
const today = () => { const x = new Date(); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0') }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true })
  const p = await ctx.newPage()
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript((t) => {
    try { sessionStorage.setItem('hasifria:opened', '1') } catch {}
    if (!localStorage.getItem('seeded')) { localStorage.setItem('seeded', '1'); localStorage.setItem('ascend:v1', JSON.stringify({ v: 1, onboarded: true, goals: [], dailyGoalMin: 10, name: '', settings: { rate: 1, autoContinue: true, skip: 15 }, progress: { 'atomic-habits-1': { pos: 0, dur: 50, done: true, last: Date.now() }, 'atomic-habits-2': { pos: 20, dur: 50, done: false, last: Date.now() }, 'good-to-great-1': { pos: 0, dur: 40, done: true, last: Date.now() - 1000 } }, readDone: { 'good-to-great-2': 1 }, notes: [], log: {}, habits: [], journal: [], actions: {}, saved: [], achievements: { first: Date.now() }, files: [], assessment: {}, initialAssessment: {}, streakSeen: t })) }
  }, today())
  await p.goto('http://localhost:4173/'); await p.waitForTimeout(1500)
  for (const [n, h] of routes) {
    await p.evaluate((h) => { location.hash = h }, h); await p.waitForTimeout(1400)
    const H = await p.evaluate(() => document.documentElement.scrollHeight)
    let i = 0
    for (let y = 0; y < H && i < 6; y += 760, i++) {
      await p.evaluate((y) => window.scrollTo(0, y), y); await p.waitForTimeout(700)
      await p.screenshot({ path: `${OUT}/${n}-${i}.png` })
    }
    console.log(n, 'height', H, 'shots', i)
  }
  console.log('errors', errs); await b.close()
})()
