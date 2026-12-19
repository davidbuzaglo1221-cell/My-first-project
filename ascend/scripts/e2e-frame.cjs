// The locked frame: the page never moves, only the view scrolls; the tab bar stays put; the private door is in the discipline tab.
const { chromium } = require('playwright')
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })
  const p = await ctx.newPage()
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); sessionStorage.setItem('hamasa:quiet', '1'); if (!localStorage.getItem('ascend:v1')) localStorage.setItem('ascend:v1', JSON.stringify({ onboarded: true })) } catch {} })
  const U = 'http://localhost:4173/#'
  for (const r of ['/', '/mastery/day', '/explore', '/progress', '/mastery/screen']) {
    await p.goto(U + r); await p.waitForTimeout(900)
    const bar0 = await p.locator('.tabbar, nav.tabs, .dock').first().boundingBox()
    await p.mouse.move(195, 500)
    for (let i = 0; i < 6; i++) { await p.mouse.wheel(0, 600); await p.waitForTimeout(80) }
    await p.waitForTimeout(400)
    const st = await p.evaluate(() => ({ doc: document.scrollingElement.scrollTop, view: document.querySelector('main.view').scrollTop, max: document.querySelector('main.view').scrollHeight - document.querySelector('main.view').clientHeight }))
    const bar1 = await p.locator('.tabbar, nav.tabs, .dock').first().boundingBox()
    ok(st.doc === 0 && (st.max <= 0 || st.view > 0), `${r}: the page stays, the view scrolls (${st.view}/${st.max})`)
    ok(bar0 && bar1 && Math.abs(bar0.y - bar1.y) < 1, `${r}: the tab bar does not move`)
  }
  // the top veil turns on with the view's scroll
  ok(await p.locator('.topveil.is-on').count() === 1, 'top veil follows the view scroll')
  // a new screen starts at the top
  await p.goto(U + '/mastery/day'); await p.waitForTimeout(800)
  ok(await p.evaluate(() => document.querySelector('main.view').scrollTop) === 0, 'a new screen starts at the top')
  // tapping the open tab scrolls back up
  await p.evaluate(() => document.querySelector('main.view').scrollTo({ top: 900 })); await p.waitForTimeout(200)
  await p.click('.tab.is-on'); await p.waitForTimeout(900)
  ok(await p.evaluate(() => document.querySelector('main.view').scrollTop) < 5, 'tapping the open tab scrolls to the top')
  // the private door
  const door = p.locator('.tprivate')
  ok(await door.count() === 1 && (await door.innerText()).includes('המקום הפרטי שלי'), 'discipline tab ends with the private place')
  await door.scrollIntoViewIfNeeded(); await p.waitForTimeout(300)
  if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/door.png' })
  await door.click(); await p.waitForTimeout(800)
  ok((await p.evaluate(() => location.hash)) === '#/mastery/urge' && await p.locator('.ucode').count() >= 1, 'it opens the code-locked place')
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '))
  await b.close()
})()
