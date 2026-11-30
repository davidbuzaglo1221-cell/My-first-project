import { useEffect, useState } from 'react'
import { MILESTONES, celebratedToday, markCelebrated, streakOf, type Streak } from '../lib/streak'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { useUI } from '../ui/uiState'

const DAYS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש']

/** The flame: drawn for this app. Gold from thirty days on. */
export function Flame({ size = 64, gold = false, lit = true }: { size?: number; gold?: boolean; lit?: boolean }) {
  const id = gold ? 'flg' : 'fle'
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className={`flame ${lit ? 'is-lit' : ''}`}>
      <defs>
        <linearGradient id={id} x1="0" y1="1" x2="0" y2="0">
          {gold ? (
            <>
              <stop offset="0" stopColor="#8a5a1c" />
              <stop offset="0.55" stopColor="#e7b765" />
              <stop offset="1" stopColor="#fff1cf" />
            </>
          ) : (
            <>
              <stop offset="0" stopColor="#185b3b" />
              <stop offset="0.55" stopColor="#8ccba5" />
              <stop offset="1" stopColor="#e6f7ec" />
            </>
          )}
        </linearGradient>
      </defs>
      <path className="flame__outer" d="M32 4c3 10 15 16 15 31a15 15 0 0 1-30 0c0-7 3-12 7-16 0 6 3 9 6 10-2-9 0-18 2-25z" fill={`url(#${id})`} />
      <path className="flame__inner" d="M32 30c2 5 7 8 7 14a7 7 0 0 1-14 0c0-4 2-6 4-8 0 3 1 4 3 5-1-4 0-8 0-11z" fill="rgba(255,255,255,0.75)" />
    </svg>
  )
}

function Medal({ m, earned }: { m: (typeof MILESTONES)[number]; earned: boolean }) {
  return (
    <li className={`smedal ${earned ? 'is-on' : ''}`}>
      <span className="smedal__disc" aria-hidden="true">
        <b>{m.days}</b>
      </span>
      <strong>{m.title}</strong>
      <small>{earned ? m.reward : `נפתח ביום ${m.days}`}</small>
    </li>
  )
}

function Week({ st }: { st: Streak }) {
  return (
    <ol className="sweek" aria-label="שבעת הימים האחרונים">
      {st.week.map((d) => (
        <li key={d.day} className={`is-${d.state === 'today' && st.todayDone ? 'active' : d.state}`}>
          <i aria-hidden="true">{d.state === 'shield' ? '◆' : ''}</i>
          <span>{DAYS[new Date(d.day + 'T12:00').getDay()]}</span>
        </li>
      ))}
    </ol>
  )
}

export function StreakScreen() {
  const s = useStore((x) => x)
  const st = streakOf(s)
  const prev = [...MILESTONES].reverse().find((m) => m.days <= st.count)?.days ?? 0
  const pct = st.next ? (st.count - prev) / (st.next.days - prev) : 1
  return (
    <div className="screen sscreen">
      <header className="shero">
        <span className="shero__glow" aria-hidden="true" />
        <Flame size={96} gold={st.best >= 30} lit={st.todayDone} />
        <strong className="shero__n">{st.count}</strong>
        <span className="shero__l">{st.count === 1 ? 'יום ברצף' : 'ימים ברצף'}</span>
        <p className="shero__line">{st.todayDone ? 'היום כבר נספר. נתראה מחר.' : st.count ? 'עוד לא עשית היום משהו. דקה אחת והרצף נשמר.' : 'הצעד הראשון של היום מתחיל רצף.'}</p>
        {!st.todayDone && (
          <button className="btn btn--primary shero__go" onClick={() => navigate('/mastery/day')}>
            לצעד של היום
          </button>
        )}
      </header>

      <section className="block">
        <Week st={st} />
        <ul className="sfacts">
          <li>
            <strong>{st.best}</strong>
            <span>השיא שלך</span>
          </li>
          <li>
            <strong>{st.shields}</strong>
            <span>מגני רצף</span>
          </li>
          <li>
            <strong>{st.earned.length}</strong>
            <span>פרסים</span>
          </li>
        </ul>
      </section>

      {st.next && (
        <section className="block snext">
          <span className="snext__k">הפרס הבא · יום {st.next.days}</span>
          <strong>{st.next.title}</strong>
          <small>{st.next.reward}</small>
          <span className="snext__bar" aria-hidden="true">
            <i style={{ width: `${Math.max(4, pct * 100)}%` }} />
          </span>
          <span className="snext__left">עוד {st.next.days - st.count} ימים</span>
        </section>
      )}

      <section className="block">
        <h2 className="glist__title">הפרסים</h2>
        <ul className="smedals">
          {MILESTONES.map((m) => (
            <Medal key={m.days} m={m} earned={st.best >= m.days} />
          ))}
        </ul>
      </section>

      <section className="block">
        <h2 className="glist__title">איך זה עובד</h2>
        <ul className="glist srules">
          <li className="glist__row">
            <span className="glist__body">
              <strong>יום נספר כשעושים משהו אמיתי</strong>
              <small>פרק, מדיטציה, הטקסט שלך, משימה, אימון, עצירה של דקה או חיסכון.</small>
            </span>
          </li>
          <li className="glist__row">
            <span className="glist__body">
              <strong>מגן רצף</strong>
              <small>כל שבעה ימים ברצף מקבלים מגן. מגן שומר על הרצף ביום אחד שפספסת. אפשר להחזיק עד שניים.</small>
            </span>
          </li>
        </ul>
      </section>
    </div>
  )
}

/** The moment: the first real step of the day lights the flame, the number climbs, a reward opens on milestone days. */
export function StreakCelebration() {
  const s = useStore((x) => x)
  const { playerOpen } = useUI()
  const st = streakOf(s)
  // Automated checks that test other screens set this for their tab, like they skip the opening.
  const quiet = (() => {
    try {
      return sessionStorage.getItem('hamasa:quiet') === '1'
    } catch {
      return false
    }
  })()
  const due = st.todayDone && !celebratedToday(s) && s.onboarded && !quiet
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!due || open || playerOpen) return
    const t = setTimeout(() => setOpen(true), 700)
    return () => clearTimeout(t)
  }, [due, open, playerOpen])
  useEffect(() => {
    if (!open) return
    setShown(Math.max(0, st.count - 1))
    const t = setTimeout(() => setShown(st.count), 650)
    try {
      navigator.vibrate?.([10, 40, 18])
    } catch {
      /* no haptics */
    }
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  if (!open) return null
  const reward = MILESTONES.find((m) => m.days === st.count)
  const close = () => (markCelebrated(), setOpen(false))
  return (
    <div className="scele" role="dialog" aria-label={`רצף של ${st.count} ימים`} onClick={close}>
      <div className="scele__embers" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 6) * 0.25}s`, animationDuration: `${2.6 + (i % 5) * 0.4}s` }} />
        ))}
      </div>
      <div className="scele__card" onClick={(e) => e.stopPropagation()}>
        <span className="scele__glow" aria-hidden="true" />
        <Flame size={110} gold={st.best >= 30} />
        <strong className="scele__n" key={shown}>
          {shown}
        </strong>
        <span className="scele__l">{st.count === 1 ? 'היום הראשון ברצף' : 'ימים ברצף'}</span>
        {reward ? (
          <div className="scele__reward">
            <span className="smedal__disc is-on" aria-hidden="true">
              <b>{reward.days}</b>
            </span>
            <span>
              <small>פרס חדש</small>
              <strong>{reward.title}</strong>
              <em>{reward.reward}</em>
            </span>
          </div>
        ) : (
          st.next && <p className="scele__next">עוד {st.next.days - st.count} ימים לפרס הבא: {st.next.title}</p>
        )}
        <div className="scele__actions">
          <button className="btn btn--primary btn--wide" onClick={close}>
            ממשיכים
          </button>
          <button className="btn btn--quiet" onClick={() => (close(), navigate('/streak'))}>
            לכל הפרסים
          </button>
        </div>
      </div>
    </div>
  )
}
