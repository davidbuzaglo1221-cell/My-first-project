import { useEffect, useMemo, useRef, useState } from 'react'
import { onScroll as onViewScroll, scroller, scrollTo as viewTo, scrollY as viewY } from '../lib/scroller'
import { bookById } from '../content'
import { fullTexts } from '../content/fulltext'
import type { Book } from '../content/types'
import { load } from '../engine/player'
import { navigate } from '../lib/router'
import { addListening, markRead, store, toggleLove, useStore } from '../lib/store'
import { narratedParagraphs, paragraphSegments, paragraphStart, usePlayer } from '../engine/player'
import { toSegments } from '../engine/sentences'
import { NoteEditor } from './Notebook'
import { IconHeart, IconPen } from '../ui/Icons'
import { toast } from '../ui/uiState'
import { Cover } from '../ui/Cover'
import { IconHeadphones, IconList } from '../ui/Icons'
import { BackButton, Sheet } from '../ui/Kit'
import { openPlayer } from '../ui/uiState'
import { NotFound } from './Explore'

const EMPTY: never[] = []
const NOOBJ: Record<string, number> = {}

export interface Chapter {
  title: string
  paragraphs: string[]
  /** The lesson that narrates this chapter, if any. */
  lessonId?: string
  takeaway?: string
  steps?: string[]
  task?: string
  ideas?: { h: string; t: string }[]
}

/** The readable text of a book: the full public-domain translation, or the הספריה edition built from its lessons. */
export function bookChapters(b: Book): { chapters: Chapter[]; full: boolean; note: string } {
  const full = fullTexts[b.id]
  if (full) {
    const chapters: Chapter[] = full.chapters.map((c) => ({ title: c.title, paragraphs: c.paragraphs }))
    // chapter 0 (foreword) and 1 share the first lesson; the rest map one to one
    chapters.forEach((c, i) => (c.lessonId = b.lessons[Math.max(0, i - 1)]?.id))
    chapters.forEach((c, i) => {
      const l = i > 0 ? b.lessons[i - 1] : undefined
      if (l) Object.assign(c, { takeaway: l.takeaway, steps: l.steps, task: l.exercise.task })
    })
    return { chapters, full: true, note: full.source }
  }
  if (b.complete)
    return {
      chapters: b.lessons.map((l) => ({ title: l.title, paragraphs: l.script.split(/\n+/), lessonId: l.id, takeaway: l.takeaway, steps: l.steps, task: l.exercise.task, ideas: l.ideas })),
      full: true,
      note: 'כל הספר, רק העיקר: כל הפרקים והרעיונות של הספר, בניסוח מקורי ומתומצת של המסע שלי, בלי מילוי. זה לא תרגום מילולי של הספר.',
    }
  const intro: Chapter = { title: 'למה הספר הזה', paragraphs: [b.tagline, b.why, ...b.ideas.map((i) => `${i.title}. ${i.body}`)] }
  return {
    chapters: [intro, ...b.lessons.map((l) => ({ title: l.title, paragraphs: l.script.split(/\n+/), lessonId: l.id }))],
    full: false,
    note: 'מהדורת המסע שלי: הסבר מקורי של רעיונות הספר, לא הטקסט של הספר עצמו. את הספר המלא אפשר לרכוש מההוצאה.',
  }
}

const SIZES = [17, 19, 21, 23, 26]

export function Reader({ id }: { id: string }) {
  const b = bookById[id]
  const prefs = useStore((s) => s.readerPrefs) ?? { size: 1, paper: 'night' as const }
  const saved = useStore((s) => s.reading?.[id])
  const [ch, setCh] = useState(saved?.ch ?? 0)
  const [toc, setToc] = useState(false)
  const [sel, setSel] = useState<number | null>(null)
  const [noteFor, setNoteFor] = useState<number | null>(null)
  const loved = (useStore((s) => s.notes) ?? EMPTY).filter((n) => n.kind === 'love' && n.bookId === id)
  const [ratio, setRatio] = useState(0)
  const restored = useRef(false)
  const data = useMemo(() => (b ? bookChapters(b) : undefined), [b])
  const player = usePlayer()
  const segLid = data?.chapters[ch]?.lessonId
  const segMap = useMemo(() => (segLid ? paragraphSegments(segLid) : []), [segLid])
  // The page follows the voice, unless the reader just scrolled by hand (then it waits 4 s before following again).
  const handScroll = useRef(0)
  useEffect(() => {
    const mark = () => (handScroll.current = Date.now())
    addEventListener('touchmove', mark, { passive: true })
    addEventListener('wheel', mark, { passive: true })
    return () => (removeEventListener('touchmove', mark), removeEventListener('wheel', mark))
  }, [])
  // Read-along: when the narration moves on from the chapter on screen to another chapter of this book, turn the page with it.
  const lastTrack = useRef(player.track?.id)
  useEffect(() => {
    const was = lastTrack.current, now = player.track?.id
    lastTrack.current = now
    if (!data || !now || now === was || was !== data.chapters[ch]?.lessonId) return
    const next = data.chapters.findIndex((c) => c.lessonId === now)
    if (next >= 0 && next !== ch) {
      setCh(next)
      store.set((s) => ({ reading: { ...s.reading, [id]: { ch: next, y: 0, last: Date.now() } } }), { immediate: true })
      viewTo(0)
    }
  }, [player.track?.id])
  // One narrated chapter can span two pages (an intro page, then the chapter): turn to the page that holds the sentence.
  useEffect(() => {
    const tid = player.track?.id
    if (!data || !tid || player.mode !== 'file' || !player.segments.length) return
    const parasOf = (c: number) => [...data.chapters[c].paragraphs, ...(data.chapters[c].ideas ?? []).map((x) => x.t)]
    const here = data.chapters[ch]
    if (here?.lessonId !== tid) return
    if (sameText(here.paragraphs, narratedParagraphs(tid))) return // the page is the narrated chapter itself
    if (textAlign(player.segments, parasOf(ch))[player.segment]) return
    let other = data.chapters.findIndex((c, k) => k !== ch && c.lessonId === tid && !!textAlign(player.segments, parasOf(k))[player.segment])
    if (other < 0) {
      // the bottom line and the steps come after the chapter's last sentence: they live on the page holding the end of the text
      const lastOf = (k: number) => textAlign(player.segments, parasOf(k)).reduce((m, x, g) => (x ? g : m), -1)
      const pages = data.chapters.map((c, k) => (c.lessonId === tid ? k : -1)).filter((k) => k >= 0)
      const end = pages.reduce((best, k) => (lastOf(k) > lastOf(best) ? k : best), pages[0])
      if (end !== ch && lastOf(end) < player.segment) other = end
    }
    if (other >= 0) (setCh(other), viewTo(0))
  }, [player.segment, player.track?.id, ch])
  const shownCh = useRef(ch)
  const jumped = useRef(player.position)
  useEffect(() => {
    if (!segLid || player.track?.id !== segLid) return
    const turned = shownCh.current !== ch
    shownCh.current = ch
    const big = turned || Math.abs(player.position - jumped.current) > 3 // a seek or a page turn: follow at once
    jumped.current = player.position
    // paused: every change is a jump the reader asked for, so always follow; playing: follow unless they just scrolled by hand
    if (player.status === 'playing' && !big && Date.now() - handScroll.current < 4000) return
    // after the page has settled (a new page first scrolls to its top), bring the sentence being said to the middle
    let f2 = 0
    const f1 = requestAnimationFrame(() => (f2 = requestAnimationFrame(() => document.querySelector('.reader .rs.is-now')?.scrollIntoView({ block: 'center', behavior: big ? 'auto' : 'smooth' }))))
    return () => (cancelAnimationFrame(f1), cancelAnimationFrame(f2))
  }, [player.segment, player.track?.id, segLid, player.status, ch])

  // Resume the exact scroll position once, then save progress while reading.
  useEffect(() => {
    if (!data) return
    if (!restored.current && saved && saved.ch === ch) {
      restored.current = true
      requestAnimationFrame(() => viewTo(saved.y))
    } else viewTo(0)
  }, [ch, data])

  useEffect(() => {
    let last = performance.now()
    let saveT: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      const sc = scroller()
      const h = sc.scrollHeight - sc.clientHeight
      const r = h > 0 ? Math.min(1, viewY() / h) : 1
      setRatio(r)
      const lid = data?.chapters[ch]?.lessonId
      if (r > 0.92 && lid) markRead(lid)
      clearTimeout(saveT)
      saveT = setTimeout(() => store.set((s) => ({ reading: { ...s.reading, [id]: { ch, y: viewY(), last: Date.now() } } })), 400)
    }
    // Reading time counts toward the daily learning goal (only while the page is visible).
    const tick = setInterval(() => {
      const now = performance.now()
      if (document.visibilityState === 'visible') addListening(Math.min(2, (now - last) / 1000))
      last = now
    }, 1000)
    onScroll()
    const offScroll = onViewScroll(onScroll)
    return () => {
      offScroll()
      clearInterval(tick)
      clearTimeout(saveT)
    }
  }, [id, ch])

  if (!b || !data) return <NotFound />
  const chapter = data.chapters[ch]
  const size = SIZES[prefs.size] ?? SIZES[1]
  const setPrefs = (p: Partial<typeof prefs>) => store.set({ readerPrefs: { ...prefs, ...p } }, { immediate: true })
  const go = (n: number) => {
    const lid = data.chapters[ch]?.lessonId
    if (n > ch && lid) markRead(lid)
    setSel(null)
    setCh(n)
    store.set((s) => ({ reading: { ...s.reading, [id]: { ch: n, y: 0, last: Date.now() } } }), { immediate: true })
  }

  // Follow the narration: when this chapter is the one playing, the sentence being said lights up and the page follows it,
  // also right after seeking forward or back (04.12.2026). Only where the page shows exactly the narrated paragraphs.
  const lid = chapter.lessonId
  const playingHere = !!lid && player.track?.id === lid && player.mode === 'file' && player.segments.length > 0
  const follows = playingHere && segMap.length === chapter.paragraphs.length + (chapter.ideas?.length ?? 0) && sameText(chapter.paragraphs, narratedParagraphs(lid!))
  // When the page splits the same text into different paragraphs (a full original text), match sentence by sentence.
  const alignAll = playingHere && !follows ? textAlign(player.segments, [...chapter.paragraphs, ...(chapter.ideas ?? []).map((x) => x.t)]) : undefined
  const aligned = alignAll?.[player.segment]
  // in text-matched pages, sentences after the last matched one are the bottom line and the steps
  const lastMatched = alignAll ? alignAll.reduce((m, x, g) => (x ? g : m), -1) : -1
  const alignedAfter = alignAll && !aligned && lastMatched >= 0 && player.segment > lastMatched ? player.segment - lastMatched - 1 : -1
  const allParas = [...chapter.paragraphs, ...(chapter.ideas ?? []).map((x) => x.t)]
  let nowPara = follows ? segMap.reduce((at, m, k) => (m.first <= player.segment ? k : at), -1) : aligned ? aligned.para : -1
  let nowSent = follows && nowPara >= 0 ? player.segment - segMap[nowPara].first - segMap[nowPara].skip : aligned ? aligned.sent : -1
  // Safety net: the page may split a paragraph into sentences differently from the narration (numbers read as words,
  // quotes). If the sentence we would light is not the one being said, find it by its text instead.
  if (follows && nowPara >= 0 && nowSent >= 0) {
    const pageSents = toSegments(allParas[nowPara] ?? '')
    const lastClosing = nowPara === allParas.length - 1 && nowSent >= pageSents.length
    const lettersOf = (s: string) => s.replace(/[^\u05d0-\u05ea]/g, '').slice(0, 8)
    if (!lastClosing && lettersOf(pageSents[nowSent] ?? '') !== lettersOf(player.segments[player.segment] ?? '')) {
      const fix = textAlign(player.segments, allParas)[player.segment]
      if (fix) ((nowPara = fix.para), (nowSent = fix.sent))
    }
  }
  // After the last paragraph the narrator says the bottom line ("השורה התחתונה") and the steps: light the brief instead.
  const pastLast0 = (nowPara === allParas.length - 1 && nowSent >= toSegments(allParas[nowPara] ?? '').length) || alignedAfter >= 0
  // which of the closing parts is being said: the bottom line, or one of the steps ("ובפועל, ...")
  const after = alignedAfter >= 0 ? alignedAfter : pastLast0 ? nowSent - toSegments(allParas[nowPara] ?? '').length : -1
  const takeSegs = chapter.takeaway ? toSegments(`השורה התחתונה: ${chapter.takeaway}`).length : 0
  let nowStep = -1
  if (pastLast0 && after >= takeSegs && chapter.steps?.length) {
    let k = after - takeSegs
    for (let j = 0; j < chapter.steps.length; j++) {
      const c = toSegments(j === 0 ? `ובפועל, ${chapter.steps[j]}` : chapter.steps[j]).length
      if (k < c) { nowStep = j; break }
      k -= c
    }
    if (nowStep < 0) nowStep = chapter.steps.length - 1
  }
  const pastLast = pastLast0 && nowStep < 0

  const para = (p: string, i: number) => {
    const isLoved = !!chapter.lessonId && loved.some((n) => n.lessonId === chapter.lessonId && n.para === i)
    return (
      <div key={i} data-para={i} className={`rpara ${sel === i ? 'is-sel' : ''} ${isLoved ? 'is-loved' : ''} ${i === nowPara ? 'is-speaking' : ''}`}>
        <p onClick={() => setSel(sel === i ? null : i)}>
          {i === nowPara && !pastLast
            ? toSegments(p).map((s, k) => (
                <span key={k} className={k === nowSent ? 'rs is-now' : k < nowSent ? 'rs is-said' : 'rs'}>
                  {s}{' '}
                </span>
              ))
            : p}
        </p>
        {sel === i && chapter.lessonId && (
          <div className="rpara__bar">
            <button onClick={() => (toast(toggleLove(id, chapter.lessonId!, i, p) ? 'נשמר באהבתי' : 'הוסר מאהבתי'), setSel(null))}>
              <IconHeart size={16} filled={isLoved} /> אהבתי
            </button>
            <button onClick={() => (setNoteFor(i), setSel(null))}>
              <IconPen size={16} /> פתק
            </button>
            <button onClick={() => (load(chapter.lessonId!, { autoplay: true, from: paragraphStart(chapter.lessonId!, i) }), openPlayer(), setSel(null))}>
              <IconHeadphones size={16} /> השמע מכאן
            </button>
          </div>
        )}
      </div>
    )
  }

  return (
    <div className={`reader reader--${prefs.paper}`} style={{ ['--rsize' as string]: `${size}px` }}>
      <div className="reader__progress" style={{ transform: `scaleX(${(ch + ratio) / data.chapters.length})` }} aria-hidden="true" />
      <header className="reader__bar">
        <BackButton fallback={`/book/${id}`} />
        <button className="reader__where" onClick={() => setToc(true)}>
          <span>{b.title}</span>
          <strong>
            פרק {ch + 1} מתוך {data.chapters.length}
          </strong>
        </button>
        <button className="icon-btn" onClick={() => setToc(true)} aria-label="תוכן העניינים">
          <IconList size={21} />
        </button>
      </header>

      <article className="reader__page">
        {ch === 0 && (
          <div className="reader__titlepage">
            <Cover book={b} size="lg" />
            <h1>{b.title}</h1>
            <p className="reader__author">{b.author}</p>
            {data.full ? <p className="reader__badge">{b.complete ? 'כל הספר, רק העיקר' : 'הספר המלא'}</p> : <p className="reader__badge reader__badge--quiet">מהדורת הספריה</p>}
          </div>
        )}
        <p className="reader__chnum">פרק {ch + 1}</p>
        <h2 className="reader__chtitle">{chapter.title}</h2>
        {chapter.lessonId && (
          <button className="reader__listen" onClick={() => (load(chapter.lessonId!, { autoplay: true, from: 0 }), openPlayer())}>
            <IconHeadphones size={16} /> האזן לפרק
          </button>
        )}
        {chapter.takeaway && (
          <p className={`reader__brief ${pastLast ? 'rs is-now' : ''}`}>
            <span>בקצרה</span>
            {chapter.takeaway}
          </p>
        )}
        <div className="reader__text">{chapter.paragraphs.map((p, i) => para(p, i))}</div>

        {chapter.ideas?.length ? (
          <section className="reader__ideas" aria-label="הרעיונות המרכזיים">
            <header className="reader__ideashead">
              <span>לעומק</span>
              <h3>{chapter.ideas.length === 1 ? 'הרעיון המרכזי' : `${chapter.ideas.length === 3 ? 'שלושה' : chapter.ideas.length === 4 ? 'ארבעה' : chapter.ideas.length === 2 ? 'שני' : chapter.ideas.length} רעיונות מרכזיים`}</h3>
            </header>
            {chapter.ideas.map((idea, k) => (
              <div key={k} className="ridea">
                <h4 className={chapter.paragraphs.length + k === nowPara && nowSent < 0 ? 'rs is-now' : ''}>
                  <span className="ridea__n">{k + 1}</span>
                  {idea.h}
                </h4>
                {para(idea.t, chapter.paragraphs.length + k)}
              </div>
            ))}
          </section>
        ) : null}

        {(chapter.steps?.length || chapter.task) && (
          <section className="reader__practice" aria-label="בפועל">
            <h3>בפועל</h3>
            {chapter.steps?.length ? (
              <ol>
                {chapter.steps.map((s, i) => (
                  <li key={i} className={i === nowStep ? 'rs is-now' : ''}>{s}</li>
                ))}
              </ol>
            ) : null}
            {chapter.task && (
              <p className="reader__task">
                <span>התרגיל של הפרק</span>
                {chapter.task}
              </p>
            )}
          </section>
        )}

        <nav className="reader__nav" aria-label="מעבר בין פרקים">
          {ch + 1 < data.chapters.length ? (
            <button className="btn btn--primary btn--wide" onClick={() => go(ch + 1)}>
              לפרק הבא: {data.chapters[ch + 1].title}
            </button>
          ) : (
            <div className="reader__end">
              <p>סיימת את הספר.</p>
              <button className="btn btn--primary" onClick={() => navigate(`/book/${id}`)}>
                חזרה לעמוד הספר
              </button>
            </div>
          )}
          {ch > 0 && (
            <button className="btn btn--quiet btn--wide" onClick={() => go(ch - 1)}>
              לפרק הקודם
            </button>
          )}
        </nav>
        <p className="reader__note">{data.note}</p>
      </article>

      <NoteEditor open={noteFor !== null} onClose={() => setNoteFor(null)} bookId={id} lessonId={chapter.lessonId} />
      <Sheet open={toc} onClose={() => setToc(false)} label="תוכן העניינים">
        <h3 className="sheet__title">תוכן העניינים</h3>
        <div className="reader__prefs">
          <div className="reader__sizes" role="group" aria-label="גודל טקסט">
            <button onClick={() => setPrefs({ size: Math.max(0, prefs.size - 1) })} aria-label="הקטן טקסט" disabled={prefs.size === 0}>
              א
            </button>
            <button onClick={() => setPrefs({ size: Math.min(SIZES.length - 1, prefs.size + 1) })} aria-label="הגדל טקסט" disabled={prefs.size === SIZES.length - 1}>
              <span style={{ fontSize: 22 }}>א</span>
            </button>
          </div>
          <div className="seg" role="radiogroup" aria-label="צבע דף">
            <button role="radio" aria-checked={prefs.paper === 'night'} className={`seg__btn ${prefs.paper === 'night' ? 'is-on' : ''}`} onClick={() => setPrefs({ paper: 'night' })}>
              לילה
            </button>
            <button role="radio" aria-checked={prefs.paper === 'ivory'} className={`seg__btn ${prefs.paper === 'ivory' ? 'is-on' : ''}`} onClick={() => setPrefs({ paper: 'ivory' })}>
              שנהב
            </button>
          </div>
        </div>
        <ol className="toc">
          {data.chapters.map((c, i) => (
            <li key={i}>
              <button className={i === ch ? 'is-on' : ''} onClick={() => (go(i), setToc(false))}>
                <span className="toc__n">{i + 1}</span>
                <span>{c.title}</span>
              </button>
            </li>
          ))}
        </ol>
      </Sheet>
    </div>
  )
}

/** Map each narrated sentence to the same sentence on the page (by its letters), in order. Cached per chapter. */
const alignCache = new Map<string, ({ para: number; sent: number } | undefined)[]>()
function textAlign(spoken: string[], paras: string[]) {
  const key = spoken.length + '|' + spoken[0] + '|' + paras[0]
  const hit = alignCache.get(key)
  if (hit) return hit
  const letters = (s: string) => s.replace(/[^\u05d0-\u05ea]/g, '')
  const page = paras.flatMap((p, para) => toSegments(p).map((s, sent) => ({ para, sent, l: letters(s) })))
  let from = 0
  const at: (number | undefined)[] = spoken.map((s) => {
    const l = letters(s).slice(0, 14)
    if (l.length < 6) return undefined // too short to recognise on its own ("אז לא."): placed by its neighbours below
    // the same sentence, or a piece of a longer sentence on the page (stay on it: the next piece may be there too)
    for (let j = from; j < page.length; j++) {
      if (page[j].l.startsWith(l) || (page[j].l.length >= 6 && l.startsWith(page[j].l.slice(0, 14)))) return (from = j + 1), j
      if (page[j].l.includes(l)) return (from = j), j
    }
    return undefined
  })
  // sentences not recognised (numbers read as words, very short lines) sit between the recognised ones around them
  const known = at.flatMap((j, g) => (j == null ? [] : [g]))
  at.forEach((j, g) => {
    if (j != null) return
    const gp = [...known].reverse().find((k) => k < g), gn = known.find((k) => k > g)
    if (gp == null || gn == null) return // before the first or after the last match: not on this page's text
    const jp = at[gp]!, jn = at[gn]!
    at[g] = Math.min(jn, jp + Math.max(1, Math.round(((g - gp) * (jn - jp)) / (gn - gp))))
  })
  const out = at.map((j) => (j == null ? undefined : { para: page[j].para, sent: page[j].sent }))
  alignCache.set(key, out)
  return out
}

/** The page shows exactly the narrated paragraphs (same count, same first and last paragraph). */
function sameText(a: string[], b: string[]) {
  return a.length === b.length && a[0] === b[0] && a[a.length - 1] === b[b.length - 1]
}
