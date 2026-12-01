// Scroll smoothness on a phone slowed four times: share of frames slower than 1.5 frames (25 ms). Target: under 5%.
// Usage: URL=<site> node scripts/perf.cjs [route ...]
const { chromium } = require('playwright')
const U = (process.env.URL || 'http://localhost:4173/') + '#'
const routes = process.argv.slice(2).length ? process.argv.slice(2) : ['/', '/progress', '/growth', '/library']
;(async () => {
  const live = U.startsWith('https')
  const b = await chromium.launch(live && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {})
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true })
  const p = await ctx.newPage()
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); if (!localStorage.getItem('ascend:v1')) localStorage.setItem('ascend:v1', JSON.stringify({ onboarded: true })) } catch {} })
  const cdp = await ctx.newCDPSession(p)
  let worst = 0
  for (const r of routes) {
    await p.goto(U + r); await p.waitForTimeout(2500)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
    const res = await p.evaluate(async () => {
      const cands = [document.scrollingElement, ...document.querySelectorAll('main, .screen, .app__main, [class*="scroll"]')].filter((e) => e && e.scrollHeight > e.clientHeight + 200 && (e === document.scrollingElement || (/(auto|scroll)/.test(getComputedStyle(e).overflowY) && !e.closest('[inert], .drawer'))))
      const el = cands.sort((a, b) => b.scrollHeight - a.scrollHeight)[0] || document.scrollingElement
      const frames = []
      let last = performance.now(), run = true
      const tick = (t) => { frames.push(t - last); last = t; if (run) requestAnimationFrame(tick) }
      requestAnimationFrame(tick)
      const max = el.scrollHeight - el.clientHeight
      for (let y = 0; y < Math.min(max, 6000); y += 48) { el.scrollTop = y; await new Promise((r) => requestAnimationFrame(r)) }
      run = false
      const f = frames.slice(2)
      return { n: f.length, slow: f.filter((d) => d > 25).length, el: (el.className || el.tagName).toString().slice(0, 30), max }
    })
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 })
    const pct = res.n ? Math.round((res.slow / res.n) * 1000) / 10 : 0
    worst = Math.max(worst, pct)
    console.log(`${pct < 5 ? 'PASS' : 'FAIL'} ${r}: ${pct}% slow frames of ${res.n} (scrolled ${res.max}px in ${res.el})`)
  }
  if (worst >= 5) process.exitCode = 1
  await b.close()
})()
