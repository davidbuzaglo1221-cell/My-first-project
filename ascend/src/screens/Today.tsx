import { TodayDeck } from '../ui/Edge'
import { useState, type ReactNode } from 'react'
import { situationOfDay, questionOfDay } from '../content/nudges'
import { addDays, dayKey } from '../lib/dates'
import { challengeOfDay, ideaOfDay, todayChecks } from '../lib/daily'
import { markRead, mastery, resetInfo, meditatedToday, readToday, tasksFor, toggleMeditated, toggleTask, type Task } from '../lib/mastery'
import { navigate } from '../lib/router'
import { toggleHabitToday, useStore, type AppState } from '../lib/store'
import { mustToday, reviewStatus } from '../lib/discipline'
import { lessonIndex } from '../content'
import { PushSheet, nextChapterId } from '../ui/Daily'
import { openSpark } from '../ui/Spark'
import { momentNow, sparkFor, sparksTaken } from '../lib/spark'
import { load } from '../engine/player'
import { openPlayer, toast } from '../ui/uiState'
import { IconCheck, IconChevron, IconLock, IconPlay } from '../ui/Icons'
import { useEffect, useRef } from 'react'
import { haptic } from '../lib/haptics'
import { streakOf } from '../lib/streak'
import { DayTools, QuickAdd, TaskRow } from './Mastery'
import { journey } from '../lib/journey'

/* ======================================================================
   One day, one place. Morning, the things you said you would do, what
   you learn today, and the evening. What is due now glows; what is done
   is checked and quiet.
   ====================================================================== */

export type Part = 'morning' | 'day' | 'learn' | 'evening'
export interface Item {
  id: string
  part: Part
  title: string
  sub?: string
  done: boolean
  time?: string
  /** Tapping the circle. Without it, the circle mirrors something the app marks itself. */
  toggle?: () => void
  /** Tapping the row. */
  open?: () => void
  task?: Task
}

const PARTS: { id: Part; title: string; from: number }[] = [
  { id: 'morning', title: 'בוקר', from: 4 },
  { id: 'day', title: 'המשימות שלי', from: 11 },
  { id: 'learn', title: 'ללמוד היום', from: 11 },
  { id: 'evening', title: 'ערב', from: 17 },
]
/** The part of the day it is now: morning until 11, the day until 17, then evening. */
export const partNow = (h = new Date().getHours()): Part => (h >= 4 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'day' : 'evening')

const byTime = (a: Task, b: Task) => (a.time ?? '99:99').localeCompare(b.time ?? '99:99') || a.at - b.at

/** Every item of today, from the real state. The same list drives this screen and the home summary. */
export { TodayDeck }

export function dayItems(s: AppState): Item[] {
  const k = dayKey()
  const c = todayChecks(s)
  const med = meditatedToday(s) || c.practice
  const plan = mastery(s).days?.[k]
  const chapterId = journey(s).current?.id ?? nextChapterId()
  const ref = lessonIndex[chapterId]
  const idea = ideaOfDay()
  const items: Item[] = [
    {
      id: 'meditation',
      part: 'morning',
      title: 'מדיטציה',
      sub: c.practice ? 'סומן מהתרגול של היום' : 'הדבר הראשון של היום',
      done: med,
      toggle: c.practice ? undefined : () => toggleMeditated(),
      open: () => navigate('/freedom'),
    },
    {
      id: 'text-m',
      part: 'morning',
      title: 'הטקסט שלי',
      sub: 'לקרוא בקול, פעם בבוקר',
      done: readToday(s, 'morning'),
      toggle: () => (markRead('morning'), !readToday(s, 'morning') && toast('קראת בבוקר')),
      open: () => navigate('/texts'),
    },
    ...tasksFor(s)
      .sort(byTime)
      .map<Item>((t) => ({ id: 'task-' + t.id, part: 'day', title: t.text, done: !!t.done, time: t.time, toggle: () => toggleTask(t.id), task: t })),
    ...mustToday(s).map<Item>((h) => ({ id: 'must-' + h.id, part: 'day', title: h.text, sub: 'פספסת אתמול. היום חובה', done: false, toggle: () => toggleHabitToday(h.id), open: () => navigate('/mastery/discipline') })),
    {
      id: 'chapter',
      part: 'learn',
      title: ref ? `שלב ${journey(s).current?.n ?? ''} · ${ref.lesson.title}`.replace('שלב  · ', '') : 'פרק אחד',
      sub: c.chapter ? `סגרת ${c.goal} מתוך ${c.goal} פרקים היום` : `${c.chapters} מתוך ${c.goal} פרקים היום · ${s.daily?.learnCue ?? ref?.book.title ?? ''}`.replace(/ · $/, ''),
      done: c.chapter,
      open: () => (load(chapterId, { autoplay: true }), openPlayer()),
    },
    ...(() => {
      const r = reviewStatus(s)
      return r.left > 0 || r.done > 0 ? [{ id: 'review', part: 'learn' as Part, title: r.left > 0 ? `לזכור: ${r.left} רעיונות` : 'לזכור', sub: 'חזרה קצרה, כדי שזה יישאר', done: r.left === 0, open: () => navigate('/notes/cards') }] : []
    })(),
    (() => {
      const taken = sparksTaken(s)
      const now = momentNow()
      return { id: 'idea', part: 'learn' as Part, title: taken.includes(now) ? `ניצוצות היום · ${taken.length} מתוך 3` : 'הניצוץ של עכשיו', sub: taken.includes(now) ? sparkFor(now).h : `${sparkFor(now).h} · נפתח בנגיעה`, done: c.idea, open: openSpark }
    })(),
    {
      id: 'text-e',
      part: 'evening',
      title: 'הטקסט שלי',
      sub: 'שוב בקול, לפני השינה',
      done: readToday(s, 'evening'),
      toggle: () => (markRead('evening'), !readToday(s, 'evening') && toast('קראת בערב')),
      open: () => navigate('/texts'),
    },
    ...(() => {
      const r = resetInfo(s, k)
      return r?.active ? [{ id: 'reset', part: 'evening' as Part, title: `30 יום חופשי · יום ${r.day}`, sub: 'סימון של דקה, והצעד של היום', done: r.checked, open: () => navigate('/mastery/urge') }] : []
    })(),
    { id: 'checkin', part: 'evening', title: 'איך אתה מרגיש', sub: questionOfDay(), done: !!s.checkins?.[k], open: () => navigate('/checkin') },
    { id: 'close', part: 'evening', title: 'סיכום היום', sub: 'דקה אחת: מה עשית, ומה מחר', done: !!plan?.closed, open: () => navigate('/evening') },
  ]
  return items
}

/** The circle: empty, due (glowing) or done (a check that lands with a small burst). */
function Mark({ done, due, onClick, label }: { done: boolean; due?: boolean; onClick?: () => void; label: string }) {
  const cls = `tmark ${done ? 'is-done' : ''} ${due ? 'is-due' : ''}`
  if (!onClick)
    return (
      <span className={cls} aria-hidden="true">
        {done && <IconCheck size={13} />}
      </span>
    )
  return (
    <button className={cls} onClick={onClick} aria-pressed={done} aria-label={done ? `${label}, בוצע` : `סמן ${label}`}>
      {done && <IconCheck size={13} />}
    </button>
  )
}

function Row({ it, due, i }: { it: Item; due: boolean; i: number }) {
  const body = (
    <>
      <span className="trow__t">
        <strong>{it.title}</strong>
        {it.sub && <small>{it.sub}</small>}
      </span>
      {it.time && <time className="trow__time">{it.time}</time>}
      {it.open && !it.task && (
        <span className="trow__go" aria-hidden="true">
          {it.id === 'chapter' && !it.done ? <IconPlay size={12} /> : <IconChevron size={16} className="chev" />}
        </span>
      )}
    </>
  )
  return (
    <li className={`trow ${it.done ? 'is-done' : ''} ${due ? 'is-due' : ''}`} style={{ ['--n' as string]: i }}>
      <Mark done={it.done} due={due} onClick={it.toggle} label={it.title} />
      {it.open ? (
        <button className="trow__body" onClick={it.open}>
          {body}
        </button>
      ) : (
        <div className="trow__body">{body}</div>
      )}
    </li>
  )
}

function Part_({ id, title, now, items, children, n0 }: { id: Part; title: string; now: boolean; items: Item[]; children?: ReactNode; n0: number }) {
  const done = items.filter((x) => x.done).length
  // The first open item of the part that is happening now is the one thing to do next.
  const next = now ? items.find((x) => !x.done) : undefined
  return (
    <section className={`tpart tpart--${id} ${now ? 'is-now' : ''}`} aria-label={title}>
      <header className="tpart__head">
        <span className="tpart__node" aria-hidden="true" />
        <h2>{title}</h2>
        {now && <span className="tpart__now">עכשיו</span>}
        {items.length > 0 && (
          <span className="tpart__count">
            {done}/{items.length}
          </span>
        )}
      </header>
      {items.length > 0 && (
        <ul className="tlist">
          {items.map((it, i) =>
            it.task ? (
              <li key={it.id} className={`trow trow--task ${it.done ? 'is-done' : ''} ${it === next ? 'is-due' : ''}`} style={{ ['--n' as string]: n0 + i }}>
                <ul className="tlist__inner">
                  <TaskRow t={it.task} tomorrow={dayKey(addDays(new Date(), 1))} />
                </ul>
              </li>
            ) : (
              <Row key={it.id} it={it} due={it === next} i={n0 + i} />
            ),
          )}
        </ul>
      )}
      {children}
    </section>
  )
}

export function TodayScreen() {
  const s = useStore((x) => x)
  const items = dayItems(s)
  const now = partNow()
  const total = items.length
  const done = items.filter((x) => x.done).length
  const tomorrowKey = dayKey(addDays(new Date(), 1))
  const tomorrow = tasksFor(s, tomorrowKey)
  const [tools, setTools] = useState(false)
  const [push, setPush] = useState(false)
  const date = new Date().toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })
  const pct = total ? done / total : 0
  let n = 0
  const part = (id: Part) => {
    const list = items.filter((x) => x.part === id)
    const n0 = n
    n += list.length
    return { list, n0 }
  }
  const m = part('morning')
  const d = part('day')
  const l = part('learn')
  const e = part('evening')
  return (
    <div className="screen tday">
      <header className="thero">
        <img src="photos/summit.webp" alt="" decoding="async" fetchPriority="high" />
        <div className="thero__text">
          <span className="thero__date">{date}</span>
          <h1>משמעת</h1>
          <div className="thero__progress" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done} aria-label="התקדמות היום">
            <span className="thero__bar">
              <i style={{ width: `${pct * 100}%` }} />
            </span>
            <span className="thero__n">
              {done === total ? 'היום הושלם' : `${done} מתוך ${total}`}
            </span>
          </div>
        </div>
      </header>

      <TodayDeck />

      {!s.push?.on && (
        <button className="tpush" onClick={() => setPush(true)}>
          <span>
            <strong>תזכורות למשימות</strong>
            <small>האפליקציה תזכיר לך בשעה שקבעת, ובערב מה שנשאר</small>
          </span>
          <IconChevron size={16} className="chev" />
        </button>
      )}
      <PushSheet open={push} onClose={() => setPush(false)} />

      <div className="ttimeline">
        <Part_ id="morning" title={PARTS[0].title} now={now === 'morning'} items={m.list} n0={m.n0} />
        <Part_ id="day" title={PARTS[1].title} now={now === 'day'} items={d.list} n0={d.n0}>
          {d.list.length === 0 && <p className="tempty">מה הדבר האחד שחייב לקרות היום?</p>}
          <div className="tadd">
            <QuickAdd day={dayKey()} placeholder="משימה להיום" />
          </div>
        </Part_>
        <Part_ id="learn" title={PARTS[2].title} now={now === 'day'} items={l.list} n0={l.n0}>
          <div className="tquote">
            <span>האתגר של היום</span>
            <p>{challengeOfDay().text}</p>
            <button className="tquote__link" onClick={() => navigate('/situation')}>
              מצב מהחיים: {situationOfDay().title} <IconChevron size={16} className="chev" />
            </button>
          </div>
        </Part_>
        <Part_ id="evening" title={PARTS[3].title} now={now === 'evening'} items={e.list} n0={e.n0}>
          <div className="ttomorrow">
            <div className="ttomorrow__head">
              <strong>מחר</strong>
              <button onClick={() => navigate('/tomorrow')}>{tomorrow.length ? `${tomorrow.length} משימות` : 'לתכנן'} <IconChevron size={16} className="chev" /></button>
            </div>
            <QuickAdd day={tomorrowKey} placeholder="משימה למחר" />
          </div>
        </Part_>
      </div>

      <section className="block ttools">
        <button className="ttools__toggle" onClick={() => setTools((x) => !x)} aria-expanded={tools}>
          <span>
            <strong>כלים לתכנון</strong>
            <small>מטרה מרכזית, לדבר את היום, סיכום מפורט</small>
          </span>
          <i aria-hidden="true">{tools ? '−' : '+'}</i>
        </button>
        {tools && <DayTools />}
      </section>

      <PrivateDoor />
    </div>
  )
}

/** The private place: always at the end of the discipline tab, in the same spot. Its name says nothing; it opens only with the code. */
function PrivateDoor() {
  const day = useStore((x) => resetInfo(x)?.day ?? 0) // a number, so the store sees no change unless the day does
  const r = day >= 1 && day <= 30 ? { active: true, day } : null
  return (
    <button className="tprivate" onClick={() => navigate('/mastery/urge')}>
      <span className="tprivate__lock" aria-hidden="true">
        <IconLock size={18} />
      </span>
      <span className="tprivate__body">
        <strong>המקום הפרטי שלי</strong>
        <small>{r?.active ? `30 יום · יום ${r.day} · נעול בקוד` : 'נעול בקוד שרק אתה יודע'}</small>
      </span>
      <IconChevron size={16} className="chev" />
    </button>
  )
}

/** Home: today in one card. How far you are, and the next few things, in the order of the day. */
export function TodayPeek() {
  const s = useStore((x) => x)
  const items = dayItems(s)
  const done = items.filter((x) => x.done).length
  const order: Part[] = (() => {
    const now = partNow()
    const all: Part[] = ['morning', 'day', 'learn', 'evening']
    return [...all.slice(all.indexOf(now)), ...all.slice(0, all.indexOf(now))]
  })()
  const open = order.flatMap((p) => items.filter((x) => x.part === p && !x.done)).slice(0, 3)
  return (
    <section className="tpeek" aria-label="היום שלך">
      <button className="tpeek__head" onClick={() => navigate('/mastery/day')}>
        <span className="tpeek__k">המשמעת של היום</span>
        <strong>{done === items.length ? 'היום סגור' : items.length - done === 1 ? 'עוד דבר אחד וסגרת את היום' : `עוד ${items.length - done} וסגרת את היום`}</strong>
        <span className="tpeek__n">
          {done}/{items.length}
        </span>
        <span className="tseg" aria-hidden="true">
          {items.map((x) => (
            <i key={x.id} className={x.done ? 'is-on' : ''} />
          ))}
        </span>
      </button>
      {open.length > 0 && (
        <ul className="tlist tlist--peek">
          {open.map((it, i) => (
            <Row key={it.id} it={it.task ? { ...it, open: () => navigate('/mastery/day') } : it} due={i === 0} i={i} />
          ))}
        </ul>
      )}
      <button className="tpeek__all" onClick={() => navigate('/mastery/day')}>
        לכל המשימות <IconChevron size={16} className="chev" />
      </button>
    </section>
  )
}

/** Mounted once. When a thing of the day is done, anywhere in the app: a tick under the finger and the distance to closing the day. */
export function DayPulse() {
  const s = useStore((x) => x)
  const items = dayItems(s)
  const done = items.filter((x) => x.done).length
  const prev = useRef<number | null>(null)
  useEffect(() => {
    const was = prev.current
    prev.current = done
    if (was === null || done <= was) return
    const left = items.length - done
    if (left === 0) {
      haptic([10, 50, 10, 50, 24])
      const n = streakOf(s).count
      toast(n > 1 ? `היום סגור. ${n} ימים ברצף.` : 'היום סגור. ככה בונים רצף.')
    } else {
      haptic(10)
      toast(left === 1 ? 'עוד דבר אחד וסגרת את היום' : `${done} מתוך ${items.length}. עוד ${left} וסגרת את היום`)
    }
  }, [done]) // eslint-disable-line react-hooks/exhaustive-deps
  return null
}
