// A phone that holds the previous version opens the new one: no black screen, and the new version takes over.
// The real site address is used (the update worker needs https); its files are served from local builds:
// first the old build, then the new one together with the old build files, as the real deploy keeps them.
// Usage: OLD=<dist of old build> NEW=<dist of new build> node scripts/e2e-upgrade.cjs
const { chromium } = require('playwright')
const fs = require('fs'), path = require('path')
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
const SITE = 'https://davidbuzaglo1221-cell.github.io/My-first-project/'
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.woff': 'font/woff', '.webmanifest': 'application/manifest+json', '.ics': 'text/calendar' }
let dirs = [process.env.OLD]
const lit = (p) => p.evaluate(() => ({ kids: document.getElementById('root')?.children.length || 0, text: (document.body.innerText || '').trim().length }))
;(async () => {
  const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {})
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'allow' })
  await ctx.route(SITE + '**', (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname.slice('/My-first-project/'.length)) || 'index.html'
    if (rel.startsWith('audio/')) return route.continue()
    for (const d of dirs) {
      const f = path.join(d, rel)
      if (fs.existsSync(f) && fs.statSync(f).isFile()) return route.fulfill({ status: 200, body: fs.readFileSync(f), headers: { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'max-age=0' } })
    }
    return route.fulfill({ status: 404, body: 'not found' })
  })
  const p = await ctx.newPage()
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); if (!localStorage.getItem('ascend:v1')) localStorage.setItem('ascend:v1', JSON.stringify({ onboarded: true })) } catch {} })
  await p.goto(SITE); await p.waitForTimeout(3000)
  const ctl = await p.evaluate(() => Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 6000))]))
  await p.reload(); await p.waitForTimeout(2000)
  const js = () => p.evaluate(() => [...document.scripts].map((s) => s.src).find((s) => s.includes('/assets/')))
  const oldJs = await js()
  ok(ctl && !!(await p.evaluate(() => navigator.serviceWorker.controller)), 'old version installed, with its update worker')
  dirs = [process.env.NEW, process.env.OLD]
  for (const n of [1, 2, 3]) {
    await p.reload({ waitUntil: 'commit' })
    const t0 = Date.now(); let first = 0
    while (Date.now() - t0 < 5000) { const s = await lit(p).catch(() => ({ kids: 0, text: 0 })); if (s.kids && s.text > 20) { first = Date.now() - t0; break } await p.waitForTimeout(80) }
    ok(first > 0 && first < 2500, `open ${n} after the update: the screen has content after ${first || 'more than 5000'} ms, never black`)
    await p.waitForTimeout(1500)
  }
  const newJs = await js()
  ok(newJs && newJs !== oldJs, 'the new version took over')
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' / '))
  await b.close()
})()
