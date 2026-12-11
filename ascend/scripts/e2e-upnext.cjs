// End of a chapter (11.12.2026): with the screen on, a card seals the finished chapter, counts down to the next one
// (it starts by itself), offers the recall first, and can be stopped. With the screen off, the book just flows on.
// Run against `npm run preview` (BASE, default http://localhost:4173).
const { chromium } = require('playwright')
let fails = 0
const ok = (c, m) => (console.log((c ? 'PASS ' : 'FAIL ') + m), c || fails++)
const OUT = process.env.SHOTS
;(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] })
  const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); sessionStorage.setItem('hamasa:quiet', '1') } catch {} })
  await p.addInitScript(() => localStorage.getItem('ascend:v1') || localStorage.setItem('ascend:v1', JSON.stringify({ onboarded: true, goals: [], dailyGoalMin: 10, name: '', narrator: 'avri', streakSeen: new Date().toISOString().slice(0, 10), settings: { rate: 1, autoContinue: true, skip: 15 } })))
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.goto((process.env.BASE || 'http://localhost:4173') + '/'); await p.waitForTimeout(1200)
  const toEnd = async (id) => {
    await p.evaluate((id) => window.__ascend.load(id, { autoplay: true, from: 0 }), id); await p.waitForTimeout(1500)
    await p.evaluate(() => window.__ascend.seek(window.__ascend.player.get().duration - 1.2, true)); await p.waitForTimeout(2600)
  }
  await toEnd('atomic-habits-1')
  const card = p.locator('.upnext')
  ok(await card.isVisible(), 'the up-next card appears when the chapter ends')
  ok(/הכוח של אחוז אחד/.test(await card.innerText()), 'it seals the chapter you finished')
  ok(/הפרק הבא · 2 מתוך/.test(await card.innerText()), 'it names the next chapter and where it sits in the book')
  if (OUT) await p.screenshot({ path: OUT + '/upnext-home.png' })
  ok((await p.evaluate(() => window.__ascend.player.get().track.id)) === 'atomic-habits-1', 'it waits before moving on')
  await p.waitForTimeout(8000)
  ok((await p.evaluate(() => window.__ascend.player.get().track.id)) === 'atomic-habits-2', 'the next chapter starts by itself after the countdown')
  ok(!(await card.isVisible()), 'the card leaves when the next chapter starts')

  await toEnd('atomic-habits-2')
  await p.locator('.upnext__x').click(); await p.waitForTimeout(9500)
  ok((await p.evaluate(() => window.__ascend.player.get().track.id)) === 'atomic-habits-2', 'stop keeps you on the finished chapter')

  await toEnd('atomic-habits-2')
  await p.locator('.upnext__recall').click(); await p.waitForTimeout(900)
  ok(await p.locator('.done').first().isVisible(), 'recall first opens the chapter-end sheet (recall, exercise, next time)')
  await p.waitForTimeout(9000)
  ok((await p.evaluate(() => window.__ascend.player.get().track.id)) === 'atomic-habits-2', 'and the next chapter waits while you recall')
  await p.keyboard.press('Escape'); await p.waitForTimeout(600)

  // open player: the card sits over the player
  await toEnd('atomic-habits-3')
  await p.locator('button[aria-label^="פתח נגן"]').first().click().catch(() => {}); await p.waitForTimeout(900)
  ok(await card.isVisible(), 'the card shows over the full player too')
  if (OUT) await p.screenshot({ path: OUT + '/upnext-player.png' })
  ok(errs.length === 0, 'no page errors ' + errs.join(' | '))
  await b.close(); process.exit(fails ? 1 : 0)
})()
