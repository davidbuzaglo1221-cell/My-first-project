// Weekly review on the progress screen, caption size in the player, saving a book for listening offline, the quote card.
const { chromium } = require('playwright')
const fs = require('fs')
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) process.exitCode = 1 }
const U = (process.env.URL || 'http://localhost:4173/') + '#'
const SHOTS = process.env.SHOTS
const shot = async (p, n) => SHOTS && p.screenshot({ path: `${SHOTS}/${n}.png` })
;(async () => {
  const live = U.startsWith('https')
  const b = await chromium.launch(live && process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY } } : {})
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: SHOTS ? 2 : 1 })
  const p = await ctx.newPage()
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); if (!localStorage.getItem('ascend:v1')) localStorage.setItem('ascend:v1', JSON.stringify({ onboarded: true })) } catch {} })
  await p.goto(U + '/'); await p.waitForTimeout(1500)

  // 1. Weekly review
  await p.evaluate(() => {
    const st = window.__ascend.store, D = 86400000, now = Date.now()
    const k = (t) => { const d = new Date(t); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0') }
    const ls = window.__ascend.books[0].lessons
    const progress = {}; [1, 2, 3].forEach((n, i) => (progress[ls[i].id] = { pos: 0, dur: 300, done: true, doneAt: now - n * D, last: now - n * D })); progress[ls[3].id] = { pos: 0, dur: 300, done: true, doneAt: now - 9 * D, last: now - 9 * D }
    const log = {}; [0, 1, 2, 3, 5].forEach((n) => (log[k(now - n * D)] = 900)); [8, 10].forEach((n) => (log[k(now - n * D)] = 600))
    const actions = { [ls[0].id]: now - D, [ls[1].id]: now - 2 * D }
    const habits = [
      { id: 'w1', text: 'עשר דקות הליכה', cue: 'אחרי הקפה של הבוקר', createdAt: now - 20 * D, checks: [0, 1, 2, 3, 4, 6, 9, 11, 12, 13, 15, 16, 17, 18].map((n) => k(now - n * D)) },
      { id: 'w2', text: 'לכתוב שלושה דברים טובים', cue: 'לפני השינה', createdAt: now - 20 * D, checks: [1, 8, 9, 10, 11].map((n) => k(now - n * D)) },
    ]
    st.set({ progress, log, actions, habits, calm: { [k(now - D)]: 10 }, streakSeen: k(now) }, { immediate: true })
  })
  await p.goto(U + '/progress'); await p.waitForTimeout(1200)
  const wk = p.locator('.wk'); await wk.scrollIntoViewIfNeeded()
  const rows = await p.locator('.wk__rows li').allInnerTexts()
  ok(rows.some((r) => r.includes('פרקים שסיימת') && r.includes('3') && r.includes('2 יותר')), 'weekly: chapters this week against last week')
  ok(rows.some((r) => r.includes('ימים פעילים')), 'weekly: active days')
  ok((await p.locator('.wk__count').first().innerText()) === '14 מתוך 66', 'weekly: each habit shows its days out of 66')
  ok((await p.locator('.wk__tag').count()) === 1 && (await p.locator('.wk__title small').innerText()).includes('הרגל אחד התחזק'), 'weekly: the habit that got stronger is marked')
  if (SHOTS) { await p.locator('.wk').evaluate((e) => e.scrollIntoView({ block: 'start' })); await p.evaluate(() => window.scrollBy(0, -90)); await p.waitForTimeout(400); await shot(p, '5-weekly') }

  // 2. Caption size
  const id = await p.evaluate(() => window.__ascend.books.flatMap((b) => b.lessons).find((l) => l.exercise && l.exercise.habit).id)
  await p.evaluate(async (id) => { await window.__ascend.load(id, { autoplay: false }) }, id)
  await p.waitForTimeout(400)
  await p.locator('.mini2__open').first().click()
  await p.waitForTimeout(900)
  await p.locator('.np2__tool[aria-label="כתוביות"]').evaluate((e) => e.click()); await p.waitForTimeout(600)
  const fs0 = await p.locator('.np2__lyrics button').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
  await p.locator('.np2__aa').evaluate((e) => e.click()); await p.waitForTimeout(600)
await p.locator('.capsize__opt', { hasText: 'גדול מאוד' }).click({ timeout: 5000 }); await p.waitForTimeout(400)
  await shot(p, '6-caption-size')
  await p.keyboard.press('Escape'); await p.waitForTimeout(500)
  const fs1 = await p.locator('.np2__lyrics button').first().evaluate((e) => parseFloat(getComputedStyle(e).fontSize))
  ok(Math.abs(fs1 / fs0 - 1.45) < 0.02, `captions: very large is 1.45x (${fs0}px to ${fs1}px)`)
  ok((await p.evaluate(() => window.__ascend.store.get().captionScale)) === 1.45, 'captions: the size is remembered')
  await shot(p, '7-captions-large')

  // 3. The quote card
  await p.locator('text=לתרגיל של הפרק').evaluate((e) => e.click()).catch(async () => { await p.locator('.np2__tool[aria-label="כתוביות"]').evaluate((e) => e.click()); await p.waitForTimeout(400); await p.locator('text=לתרגיל של הפרק').evaluate((e) => e.click()) })
  await p.waitForTimeout(1000)
  ok((await p.locator('.qshare__open').count()) === 0, 'card: offered only after the recall try')
  await p.locator('.recall__skip').click(); await p.waitForTimeout(500)
  await p.locator('.qshare__open').click(); await p.waitForTimeout(2500)
  const dims = await p.locator('.qshare__img').evaluate((i) => [i.naturalWidth, i.naturalHeight])
  ok(dims[0] === 1080 && dims[1] === 1920, 'card: a 1080x1920 picture is ready to share')
  if (SHOTS) {
    const b64 = await p.locator('.qshare__img').evaluate(async (i) => { const r = await fetch(i.src); const bl = await r.blob(); return await new Promise((res) => { const fr = new FileReader(); fr.onload = () => res(fr.result.split(',')[1]); fr.readAsDataURL(bl) }) })
    fs.writeFileSync(`${SHOTS}/9-quote-card.png`, Buffer.from(b64, 'base64'))
    await p.locator('.qshare').scrollIntoViewIfNeeded(); await shot(p, '8-card-in-app')
  }
  await p.keyboard.press('Escape'); await p.waitForTimeout(400)

  // 4. Save a book, then listen with no network
  const bookId = await p.evaluate((id) => window.__ascend.books.find((b) => b.lessons.some((l) => l.id === id)).id, id)
  await p.goto(U + '/book/' + bookId); await p.waitForTimeout(1200)
  await p.locator('.dlbtn').click()
  await p.waitForFunction(() => document.querySelector('.dlbtn.is-on'), null, { timeout: 120000 })
  await p.waitForTimeout(600)
  await shot(p, '10-book-saved')
  const saved = await p.evaluate(async () => (await (await caches.open('hamasa-audio')).keys()).length)
  ok(saved > 0, `offline: ${saved} audio files saved on the device`)
  await ctx.setOffline(true)
  const play = await p.evaluate(async (id) => {
    await window.__ascend.load(id, { autoplay: false })
    const el = window.__ascend.audio()
    await new Promise((r) => setTimeout(r, 1500))
    const src = (el && el.src) || ''
    return { src: src.slice(0, 5), ready: el ? el.readyState : -1, dur: el ? el.duration : 0 }
  }, id)
  ok(play.src === 'blob:' && play.ready >= 1 && play.dur > 0, `offline: the chapter plays from the device with no network (${JSON.stringify(play)})`)
  await ctx.setOffline(false)
  ok(errs.length === 0, 'no page errors ' + errs.slice(0, 2).join(' / '))
  await b.close()
})()
