import { useEffect, useState } from 'react'
import { MOMENTS, momentNow, momentOpen, sparkFor, sparksTaken, type Moment } from '../lib/spark'
import { navigate } from '../lib/router'
import { takeSpark, useStore } from '../lib/store'
import { IconPlay, IconSpark } from './Icons'
import { startLesson } from './Kit'

/** Re-reads the hour once a minute, so a new moment opens while the app is on screen. */
function useHour() {
  const [h, setH] = useState(() => new Date().getHours())
  useEffect(() => {
    const t = setInterval(() => setH(new Date().getHours()), 60_000)
    return () => clearInterval(t)
  }, [])
  return h
}

/** Opens home at the spark (from the day list or a reminder). */
export function openSpark() {
  const go = () => document.getElementById('spark')?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  if (location.hash === '' || location.hash === '#/') return go()
  navigate('/')
  setTimeout(go, 380)
}

/** The hero chip: what waits now, or how many sparks you opened today. */
export function SparkChip() {
  const h = useHour()
  const taken = sparksTaken({ sparks: useStore((x) => x.sparks) })
  const now = momentNow(h)
  const m = MOMENTS.find((x) => x.id === now)!
  const waiting = !taken.includes(now)
  return (
    <button className={`ed-streak ed-spark ${waiting ? 'is-waiting' : ''}`} onClick={openSpark}>
      <IconSpark size={14} />
      {waiting ? `ניצוץ ${m.of} מחכה` : `${taken.length} מתוך 3 ניצוצות היום`}
    </button>
  )
}

/** Three short doses a day. The heading first, the idea on a tap, and the next one already in view. */
export function Spark() {
  const h = useHour()
  const now = momentNow(h)
  const taken = sparksTaken({ sparks: useStore((x) => x.sparks) })
  const [sel, setSel] = useState<Moment>(now)
  const [burst, setBurst] = useState(0)
  useEffect(() => setSel(now), [now])
  const idea = sparkFor(sel)
  const m = MOMENTS.find((x) => x.id === sel)!
  const open = taken.includes(sel)
  const reveal = () => {
    takeSpark(sel)
    navigator.vibrate?.([8, 40, 14])
    setBurst((b) => b + 1)
  }
  const next = MOMENTS.find((x) => !momentOpen(x.id, h))
  const missed = MOMENTS.filter((x) => momentOpen(x.id, h) && !taken.includes(x.id) && x.id !== sel)
  const all = taken.length === 3
  const foot = all
    ? 'שלושה ניצוצות היום. מחר שלושה חדשים.'
    : missed.length && open
      ? `ניצוץ ${missed[0].of} עוד מחכה לך, אפשר להשלים`
      : next
        ? `הניצוץ הבא ב${next.label}, מ־${next.from}:00`
        : 'מחר בבוקר מחכה ניצוץ חדש.'

  return (
    <section className={`spark spark--${sel} ${all ? 'is-all' : ''}`} id="spark" aria-label="הניצוץ">
      <span className="spark__halo" aria-hidden="true" />
      <div className="spark__glass">
        <div className="spark__moments" role="tablist" aria-label="שלושה ניצוצות ביום">
          {MOMENTS.map((x) => {
            const ok = momentOpen(x.id, h)
            const t = taken.includes(x.id)
            return (
              <button
                key={x.id}
                role="tab"
                aria-selected={sel === x.id}
                disabled={!ok}
                className={`spark__m ${t ? 'is-taken' : ''} ${sel === x.id ? 'is-sel' : ''} ${x.id === now && !t ? 'is-now' : ''}`}
                onClick={() => setSel(x.id)}
              >
                <i aria-hidden="true" />
                <span>{x.label}</span>
                {!ok && <small>מ־{x.from}:00</small>}
              </button>
            )
          })}
        </div>
        <p className="spark__k">
          <IconSpark size={13} /> הניצוץ של {m.of} · {idea.bookTitle}
        </p>
        <h2 className="spark__h" key={'h' + sel}>
          {idea.h}
        </h2>
        {open ? (
          <div className="spark__body" key={'b' + sel}>
            <p>{idea.t}</p>
            <button className="spark__listen" onClick={() => startLesson(idea.lessonId)}>
              <IconPlay size={12} /> לשמוע את הפרק כולו
            </button>
          </div>
        ) : (
          <button className="spark__open" onClick={reveal}>
            לפתוח את הניצוץ
          </button>
        )}
        <p className="spark__foot">
          <span className="spark__count" aria-label={`${taken.length} מתוך 3`}>
            {MOMENTS.map((x) => (
              <b key={x.id} className={taken.includes(x.id) ? 'is-on' : ''} />
            ))}
          </span>
          {foot}
        </p>
        {burst > 0 && (
          <span className="spark__burst" key={burst} aria-hidden="true">
            {Array.from({ length: 14 }, (_, i) => (
              <i key={i} style={{ ['--a' as string]: `${(i / 14) * 360 + (i % 2) * 9}deg`, ['--r' as string]: `${70 + (i % 3) * 26}px` }} />
            ))}
          </span>
        )}
      </div>
    </section>
  )
}

