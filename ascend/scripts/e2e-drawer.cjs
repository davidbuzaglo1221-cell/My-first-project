// The side menu: the two-line button on every screen, the drawer, every row opens its real page, and every way to close it.
const { chromium } = require('playwright')
const ok = (c, m) => console.log((c ? 'PASS ' : 'FAIL ') + m)
;(async () => {
  const b = await chromium.launch()
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true })
  const p = await ctx.newPage()
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); sessionStorage.setItem('hamasa:quiet', '1'); if (!localStorage.getItem('ascend:v1')) localStorage.setItem('ascend:v1', JSON.stringify({ onboarded: true })) } catch {} })
  const U = 'http://localhost:4173/#'
  const isOpen = () => p.evaluate(() => document.querySelector('.drawer')?.classList.contains('is-open'))

  await p.goto(U + '/'); await p.waitForTimeout(800)
  ok((await p.locator('.menubtn i').count()) === 2, 'menu button: exactly two lines')
  ok(!(await p.locator('.hubbtn').count()), 'the old two-dot button is gone from home')
  await p.click('.menubtn'); await p.waitForTimeout(550)
  ok(await isOpen(), 'drawer opens')
  const box = await p.locator('.drawer__panel').boundingBox()
  ok(box && Math.round(box.x + box.width) === 390, 'drawer sits on the right edge (RTL)')
  ok((await p.locator('.drawer__brand').innerText()).includes('המסע שלי'), 'drawer title in Hebrew (10.12.2026: no Latin labels)')
  const groups = await p.locator('.drawer__group h2').allInnerTexts()
  ok(groups.length >= 4 && groups[0] === 'כל יום', 'groups (09.12.2026: 14 items in 4 groups): ' + groups.join(' · '))
  ok((await p.locator('.drawer__row.is-here').innerText()).includes('הבית'), 'home row marked as current')
  ok((await p.locator('.drawer__row').count()) === (await p.locator('.drawer__row .drawer__ic svg').count()), 'every row has an icon')
  ok(await p.evaluate(() => !!document.querySelector('main.view')?.inert), 'page behind is inert while the drawer is open')
  // double open does nothing
  await p.evaluate(() => document.querySelector('.menubtn')?.click()); await p.waitForTimeout(200)
  ok((await p.locator('.drawer.is-open').count()) === 1, 'no double open')

  // search
  await p.fill('.drawer__search input', 'שינה'); await p.waitForTimeout(150)
  ok((await p.locator('.drawer__row').count()) === 1 && (await p.locator('.drawer__row').innerText()).includes('שינה'), 'search finds the sleep topic')
  await p.fill('.drawer__search input', 'זזזז'); await p.waitForTimeout(150)
  ok(await p.locator('.drawer__empty').isVisible(), 'search: nothing found says so')
  await p.fill('.drawer__search input', '')

  // close: scrim, button, Escape, swipe
  await p.mouse.click(30, 400); await p.waitForTimeout(500)
  ok(!(await isOpen()), 'tap outside closes')
  await p.click('.menubtn'); await p.waitForTimeout(500); await p.click('.drawer__close'); await p.waitForTimeout(500)
  ok(!(await isOpen()), 'close button closes')
  await p.click('.menubtn'); await p.waitForTimeout(500); await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  ok(!(await isOpen()), 'Escape closes')
  await p.click('.menubtn'); await p.waitForTimeout(500)
  await p.evaluate(() => {
    const el = document.querySelector('.drawer__panel')
    const t = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: 300 })
    el.dispatchEvent(new TouchEvent('touchstart', { touches: [t(120)], bubbles: true }))
    for (const x of [140, 170, 210, 260]) el.dispatchEvent(new TouchEvent('touchmove', { touches: [t(x)], bubbles: true }))
    el.dispatchEvent(new TouchEvent('touchend', { touches: [], bubbles: true }))
  }); await p.waitForTimeout(500)
  ok(!(await isOpen()), 'swipe right closes')

  // every row opens its page, the drawer closes, the row is then marked, nothing crashes
  await p.click('.menubtn'); await p.waitForTimeout(500)
  const rows = await p.locator('.drawer__row').evaluateAll((els) => els.map((e) => e.querySelector('.drawer__t').textContent))
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)
  let good = 0
  for (const [i, title] of rows.entries()) {
    await p.click('.menubtn'); await p.waitForTimeout(480)
    await p.locator('.drawer__row').nth(i).click(); await p.waitForTimeout(650)
    const closed = !(await isOpen())
    const crashed = await p.locator('.guard').count()
    await p.click('.menubtn'); await p.waitForTimeout(480)
    const here = (await p.locator('.drawer__row.is-here').allInnerTexts()).join('')
    await p.keyboard.press('Escape'); await p.waitForTimeout(350)
    if (closed && !crashed && here.includes(title)) good++
    else console.log('FAIL row', title, { closed, crashed, here })
  }
  ok(good === rows.length, `all ${rows.length} rows open their page and are marked current`)

  // a book marks its world
  await p.goto(U + '/book/atomic-habits'); await p.waitForTimeout(700)
  await p.click('.menubtn'); await p.waitForTimeout(500)
  ok((await p.locator('.drawer__row.is-here').count()) === 1, 'inside a book, its world is marked')
  await p.keyboard.press('Escape')

  // small phone
  await p.setViewportSize({ width: 320, height: 568 })
  await p.goto(U + '/mastery/day'); await p.waitForTimeout(700)
  ok(await p.locator('.menubtn').isVisible(), 'small phone: button visible')
  await p.click('.menubtn'); await p.waitForTimeout(500)
  const sb = await p.locator('.drawer__panel').boundingBox()
  ok(sb.width <= 290 && (await p.locator('.drawer__row').first().isVisible()), 'small phone: drawer fits and leaves room to tap outside')
  ok(await p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), 'small phone: no sideways scroll')

  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' / '))
  await b.close()
})()
