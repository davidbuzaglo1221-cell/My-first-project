import { useEffect, useRef, useState } from 'react'
import { lessonIndex, pathById } from '../content'
import { doEdge, edgeDoneToday, edgeOfDay, edgeReps, edgeRing, edgeWeek, swapEdge, zoneScale, RINGS, stepsText } from '../lib/edge'
import { stageDone } from '../lib/journey'
import { haptic } from '../lib/haptics'
import { todayChecks } from '../lib/daily'
import { dayKey } from '../lib/dates'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { ChapterGoal } from './Daily'
import { IconCheck, IconPlay } from './Icons'
import { startLesson } from './Kit'

/** The comfort zone as a picture: the inner disc is you, it grows with every act and never shrinks. */
function Zone({ reps, ring, grow }: { reps: number; ring: number; grow: boolean }) {
  return (
    <div className={`zone ${grow ? 'is-grow' : ''}`} style={{ ['--z' as string]: zoneScale(reps) }} aria-hidden="true">
      {grow && (
        <span className="zone__burst">
          {Array.from({ length: 12 }, (_, i) => (
            <i key={i} style={{ ['--a' as string]: `${i * 30}deg`, ['--d' as string]: `${(i % 3) * 40}ms` }} />
          ))}
        </span>
      )}
      {RINGS.map((_, i) => (
        <span key={i} className={`zone__ring ${i <= ring ? 'is-on' : ''}`} style={{ ['--r' as string]: i }} />
      ))}
      <span className="zone__core" />
      <strong className="zone__n">{reps}</strong>
    </div>
  )
}

export function EdgeCard() {
  const s = useStore((x) => x)
  const reps = edgeReps(s)
  const { index, ring, toNext, nextName } = edgeRing(reps)
  const act = edgeOfDay(s)
  const done = edgeDoneToday(s)
  const week = edgeWeek(s)
  const [grow, setGrow] = useState(false)
  const go = () => {
    doEdge(act.id)
    haptic([12, 50, 24])
    setGrow(true)
    setTimeout(() => setGrow(false), 1300)
  }
  return (
    <section className={`edge ${done ? 'is-done' : ''}`} aria-label="הקצה של היום">
      <div className="edge__head">
        <Zone reps={reps} ring={index} grow={grow} />
        <span className="edge__kicker">
          {done ? 'הקצה של היום מאחוריך' : 'הקצה של היום'}
          <small>{ring.name}</small>
        </span>
      </div>
      <div className="edge__body">
        <p className="edge__act">{done ? `${stepsText(reps)} מחוץ לאזור הנוחות. האזור שלך רק גדל.` : act.text}</p>
        <p className="edge__why">{done ? (week > 1 ? `${week} ימים השבוע. יום שפספסת לא מוחק כלום.` : 'מחר מחכה צעד חדש.') : act.why}</p>
        {!done && (
          <div className="edge__actions">
            <button className="edge__do" onClick={go}>
              <IconCheck size={16} /> עשיתי
            </button>
            <button className="edge__swap" onClick={swapEdge}>
              צעד אחר
            </button>
          </div>
        )}
        {toNext > 0 && (
          <span className="edge__next">
            עוד {stepsText(toNext)} ל{nextName}
          </span>
        )}
      </div>
    </section>
  )
}

/** The comfort-zone path: the next chapter and how far along you are. */
export function EdgePathCard() {
  const s = useStore((x) => x)
  const p = pathById['path-edge']
  const done = p.lessonIds.filter((id) => stageDone(s, id)).length
  const nextId = p.lessonIds.find((id) => !stageDone(s, id))
  const ref = nextId ? lessonIndex[nextId] : undefined
  return (
    <section className="epath" aria-label={`מסלול ${p.title}`}>
      <button className="epath__head" onClick={() => navigate(`/path/${p.id}`)}>
        <span className="edge__kicker">המסלול שלך</span>
        <strong className="epath__title">{p.title}</strong>
      </button>
      <ol className="epath__steps" aria-label={`${done} מתוך ${p.lessonIds.length} פרקים`}>
        {p.lessonIds.map((id) => (
          <li key={id} className={stageDone(s, id) ? 'is-done' : id === nextId ? 'is-now' : ''} />
        ))}
      </ol>
      {ref ? (
        <button className="epath__next" onClick={() => startLesson(ref.lesson.id)}>
          <span className="epath__play" aria-hidden="true">
            <IconPlay size={14} />
          </span>
          <span className="epath__t">
            <small>
              פרק {done + 1} מתוך {p.lessonIds.length} · {ref.book.title}
            </small>
            <strong>{ref.lesson.title}</strong>
          </span>
        </button>
      ) : (
        <p className="edge__why">סיימת את המסלול. עכשיו זה רק תרגול.</p>
      )}
    </section>
  )
}

/** Three slides for today: the chapter goal, the edge, the path. Swipe or tap a dot. */
export function TodayDeck() {
  const ref = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const names = ['היעד של היום', 'הקצה של היום', 'המסלול שלך']
  useEffect(() => {
    const el = ref.current
    if (!el) return
    // The slide that is mostly in view is the current one: works for swipes, dot taps and smooth scrolling alike.
    const io = new IntersectionObserver(
      (entries) => entries.forEach((x) => x.intersectionRatio >= 0.6 && setAt(Array.prototype.indexOf.call(el.children, x.target))),
      { root: el, threshold: [0.6] },
    )
    Array.from(el.children).forEach((c) => io.observe(c))
    let hint: number | undefined
    if (!localStorage.getItem('hamasa:deck-hint') && !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      hint = window.setTimeout(() => {
        el.classList.add('is-hint')
        localStorage.setItem('hamasa:deck-hint', '1')
      }, 900)
    }
    return () => (io.disconnect(), clearTimeout(hint))
  }, [])
  const goTo = (i: number) => {
    const el = ref.current
    const slide = el?.children[i]
    if (!el || !slide) return
    setAt(i)
    const r = slide.getBoundingClientRect()
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    el.scrollTo({ left: el.scrollLeft + r.left + r.width / 2 - (el.getBoundingClientRect().left + el.clientWidth / 2), behavior: still ? 'auto' : 'smooth' })
  }
  const s = useStore((x) => x)
  const { chapters, goal } = todayChecks(s)
  const p = pathById['path-edge']
  const pathToday = p.lessonIds.some((id) => {
    const at = s.progress[id]?.doneAt ?? (s.progress[id]?.done ? s.progress[id]?.last : undefined) ?? s.readDone?.[id]
    return !!at && dayKey(at) === dayKey()
  })
  const closed = [chapters >= goal, edgeDoneToday(s), pathToday]
  const n = closed.filter(Boolean).length
  // A pip that lights up while you watch pops; the third one closes the day with a burst and a long double tap.
  const was = useRef(closed)
  const [pop, setPop] = useState<boolean[]>([false, false, false])
  const [party, setParty] = useState(false)
  const sig = closed.join()
  useEffect(() => {
    const fresh = closed.map((c, i) => c && !was.current[i])
    was.current = closed
    if (!fresh.some(Boolean)) return
    setPop(fresh)
    const t = [setTimeout(() => setPop([false, false, false]), 900)]
    if (closed.every(Boolean)) {
      haptic([18, 60, 18, 60, 40])
      setParty(true)
      t.push(setTimeout(() => setParty(false), 2000))
    }
    return () => t.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sig])
  return (
    <section className={`deck ${n === 3 ? 'is-closed' : ''} ${party ? 'is-party' : ''}`} aria-label="האתגרים של היום" aria-roledescription="שקופיות">
      {party && (
        <span className="deck__party" aria-hidden="true">
          {Array.from({ length: 18 }, (_, i) => (
            <i key={i} style={{ ['--a' as string]: `${i * 20}deg`, ['--d' as string]: `${(i % 4) * 50}ms`, ['--r' as string]: `${70 + (i % 3) * 30}px` }} />
          ))}
        </span>
      )}
      <header className="deck__head">
        <h2>האתגרים של היום</h2>
        <span className="deck__score" aria-label={`${n} מתוך 3 נסגרו היום`}>
          {closed.map((c, i) => (
            <i key={i} className={`${c ? 'is-on' : ''} ${pop[i] ? 'is-pop' : ''}`} />
          ))}
          <b>{n === 3 ? 'היום סגור' : `${n}/3`}</b>
        </span>
      </header>
      <div className="deck__track" ref={ref}>
        {[<ChapterGoal key="g" />, <EdgeCard key="e" />, <EdgePathCard key="p" />].map((c, i) => (
          <div key={i} className={`deck__slide ${i === at ? 'is-at' : ''} ${closed[i] ? 'is-closed' : ''}`} aria-roledescription="שקופית" aria-label={names[i]}>
            {c}
          </div>
        ))}
      </div>
      <div className="deck__dots" role="tablist">
        {names.map((n, i) => (
          <button key={n} role="tab" aria-selected={i === at} aria-label={n} className={i === at ? 'is-on' : ''} onClick={() => goTo(i)} />
        ))}
      </div>
    </section>
  )
}
