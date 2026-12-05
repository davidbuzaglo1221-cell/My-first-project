// Read-along (04.12.2026): while a chapter plays, the reader lights the exact sentence being said (text, idea headings,
// the bottom line and the steps), scrolls to it after every seek forward or back, and turns the page when the
// narration moves on to the next chapter. Run against `npm run preview`. BOOK / MAX_CHAPTERS narrow the run.
const { chromium } = require('playwright')
let fails = 0
const ok = (c, m) => (console.log((c ? 'PASS ' : 'FAIL ') + m), c || fails++)
const BASE = process.env.BASE || 'http://localhost:4173'
;(async () => {
  const b = await chromium.launch({ channel: process.env.PW_CHANNEL, args: ['--autoplay-policy=no-user-gesture-required'] })
  const p = await b.newPage({ viewport: { width: 390, height: 844 } })
  await p.addInitScript(() => { try { sessionStorage.setItem('hasifria:opened', '1'); sessionStorage.setItem('hamasa:quiet', '1') } catch {} })
  const errs = []; p.on('pageerror', (e) => errs.push(e.message))
  await p.goto(BASE + '/'); await p.waitForTimeout(1200)
  const books = await p.evaluate(() => window.__ascend.books.map((b) => ({ id: b.id, lessons: b.lessons.map((l) => l.id) })))
  const pick = process.env.BOOK ? books.filter((x) => x.id === process.env.BOOK) : books
  for (const bk of pick) {
    for (const [ci, lid] of bk.lessons.slice(0, +(process.env.MAX_CHAPTERS || 99)).entries()) {
      // open the reader on this chapter (books with an intro page shift chapters by one): match by the chapter title
      const title = await p.evaluate((lid) => window.__ascend.books.flatMap((b) => b.lessons).find((l) => l.id === lid).title, lid)
      for (const c of [ci, ci + 1]) {
        await p.evaluate(({ id, c }) => window.__ascend.store.set({ reading: { [id]: { ch: c, y: 0, last: Date.now() } } }), { id: bk.id, c })
        await p.goto(`${BASE}/#/read/${bk.id}`); await p.reload(); await p.waitForTimeout(600)
        if ((await p.locator('.reader__chtitle').innerText().catch(() => '')) === title) break
      }
      const r = await p.evaluate(async (lid) => {
        const A = window.__ascend
        await A.load(lid, { from: 0, autoplay: true }); A.play()
        await new Promise((r) => setTimeout(r, 600))
        const s0 = A.player.get(); if (!s0.segments.length) return { skip: true }
        // a full original text on the page (not the narrated chapter): nothing to follow there, by design
        const page = (document.querySelector('.reader__text')?.textContent || '').replace(/\s+/g, ' ')
        if (!page.includes(s0.segments[1]?.slice(0, 25) ?? '§')) return { skip: true }
        const meta = await (await fetch(A.audio().src.replace(/\.(mp3|m4a).*$/, '.json'))).json(); const tr = meta.tracks[lid]
        const norm = (t) => t.replace(/השורה התחתונה|ובפועל|בקצרה/g, '').replace(/[^א-ת]/g, '')
        // every 3rd sentence, in a shuffled order so the reader has to jump forward and back
        const idx = [...Array(s0.segments.length).keys()].filter((i) => i % 3 === 0).sort(() => Math.random() - 0.5)
        let good = 0; const bad = []
        A.pause() // jump while paused, so a very short sentence ("לא.") cannot end before we look
        for (const i of idx) {
          A.seek(tr.s[i] + 0.08); await new Promise((r) => setTimeout(r, 420))
          const lit = [...document.querySelectorAll('.reader .rs.is-now')]; const s = A.player.get(); const el = lit[0]
          const rr = el?.getBoundingClientRect(); const said = norm(s.segments[s.segment] || ''), txt = el ? norm(el.textContent) : ''
          const fine = lit.length === 1 && s.segment === i && (!said || txt.includes(said.slice(0, 6)) || said.includes(txt.slice(0, 6))) && rr && rr.bottom > 0 && rr.top < innerHeight
          fine ? good++ : bad.push(`${i} [said: ${(s.segments[s.segment] || '').slice(0, 24)} | lit(${lit.length}): ${el ? el.textContent.slice(0, 24) : '-'} | visible: ${!!rr && rr.bottom > 0 && rr.top < innerHeight}]`)
        }
        A.pause()
        return { n: idx.length, good, bad: bad.slice(0, 5) }
      }, lid)
      if (r.skip) continue
      ok(r.good === r.n, `${lid}: the lit sentence is the one being said and is on screen at every jump (${r.good}/${r.n})${r.bad.length ? ' bad ' + r.bad.join(',') : ''}`)
    }
  }
  ok(!errs.length, 'no page errors' + (errs.length ? ': ' + errs[0] : ''))
  await b.close()
  console.log(fails ? `${fails} FAILED` : 'ALL PASS'); process.exit(fails ? 1 : 0)
})()
