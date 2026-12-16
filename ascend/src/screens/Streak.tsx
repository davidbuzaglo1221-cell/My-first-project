import { useEffect, useRef, useState } from 'react'
import { haptic } from '../lib/haptics'
import { burst, launch } from '../lib/sfx'
import { MILESTONES, celebratedToday, enteredToday, markCelebrated, markEntered, streakOf, type Streak } from '../lib/streak'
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
              <stop offset="0" stopColor="#5e4318" />
              <stop offset="0.55" stopColor="#c9a15c" />
              <stop offset="1" stopColor="#f3e2bf" />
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

// ice, electric and white: the same light as the glass
const SPARKS = ['#ffffff', 'rgb(255, 232, 217)', 'rgb(255, 203, 169)', 'rgb(255, 148, 77)', 'rgb(255, 130, 47)', 'rgb(255, 178, 127)']

/**
 * Fireworks behind the streak card: rockets rise with a trail and burst into ice-blue and white sparks that fall and
 * fade, each with its sound (sfx.ts) panned to where it bursts. Plays once, about four seconds. None with reduced motion.
 */
function Fireworks({ shots }: { shots: number }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current
    const ctx = c?.getContext('2d')
    if (!c || !ctx || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const dpr = Math.min(2, devicePixelRatio || 1)
    const W = c.clientWidth
    const H = c.clientHeight
    c.width = W * dpr
    c.height = H * dpr
    ctx.scale(dpr, dpr)
    type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: string; r: number; glitter: boolean }
    type Rocket = { x0: number; x: number; y: number; ty: number; t0: number; rise: number; size: number; color: string; done: boolean }
    const sparks: Spark[] = []
    const plan = [0, 0.5, 0.95, 1.5, 1.85, 2.5].slice(0, shots)
    const xs = [0.3, 0.72, 0.5, 0.2, 0.82, 0.5]
    const rockets: Rocket[] = plan.map((t0, i) => ({
      x0: W * xs[i],
      x: W * xs[i],
      y: H + 10,
      ty: H * (0.12 + ((i * 37) % 31) / 100),
      t0,
      rise: 0.75 + (i % 3) * 0.08,
      size: i === plan.length - 1 ? 1.25 : 0.8 + (i % 3) * 0.12,
      color: SPARKS[i % SPARKS.length],
      done: false,
    }))
    rockets.forEach((r) => launch(r.t0, (r.x0 / W) * 2 - 1, r.rise))
    const start = performance.now()
    let last = start
    let raf = 0
    const frame = (now: number) => {
      const t = (now - start) / 1000
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      ctx.globalCompositeOperation = 'destination-out'
      ctx.fillStyle = 'rgba(0,0,0,0.2)'
      ctx.fillRect(0, 0, W, H)
      ctx.globalCompositeOperation = 'lighter'
      for (const r of rockets) {
        if (r.done || t < r.t0) continue
        const p = Math.min(1, (t - r.t0) / r.rise)
        const e = 1 - Math.pow(1 - p, 3)
        r.y = H + 10 - (H + 10 - r.ty) * e
        r.x = r.x0 + Math.sin(p * 3) * 6
        ctx.fillStyle = '#fff1d6'
        ctx.beginPath()
        ctx.arc(r.x, r.y, 2.2, 0, Math.PI * 2)
        ctx.fill()
        if (p >= 1) {
          r.done = true
          burst(0, (r.x / W) * 2 - 1, r.size)
          if (r.size > 1) haptic([12, 30, 12])
          const n = Math.round(70 * r.size)
          for (let i = 0; i < n; i++) {
            const a = (i / n) * Math.PI * 2 + Math.random() * 0.2
            const v = (150 + Math.random() * 150) * r.size
            sparks.push({
              x: r.x,
              y: r.y,
              vx: Math.cos(a) * v,
              vy: Math.sin(a) * v,
              life: 0,
              max: 1.1 + Math.random() * 0.7,
              color: Math.random() < 0.7 ? r.color : SPARKS[(Math.random() * SPARKS.length) | 0],
              r: 1.2 + Math.random() * 1.4,
              glitter: Math.random() < 0.3,
            })
          }
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i]
        s.life += dt
        if (s.life > s.max) {
          sparks.splice(i, 1)
          continue
        }
        s.vx *= 0.975
        s.vy = s.vy * 0.975 + 70 * dt
        s.x += s.vx * dt
        s.y += s.vy * dt
        const fade = 1 - s.life / s.max
        if (s.glitter && Math.random() < 0.4) continue
        ctx.globalAlpha = Math.pow(fade, 0.6) // bright, then a quick fade at the end
        ctx.fillStyle = s.color
        ctx.beginPath()
        ctx.arc(s.x, s.y, s.r * (0.6 + fade * 0.6), 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalAlpha = 1
      if (t < plan[plan.length - 1] + 3.2) raf = requestAnimationFrame(frame)
      else ctx.clearRect(0, 0, W, H)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [shots])
  return <canvas ref={ref} className="scele__fireworks" aria-hidden="true" />
}

/**
 * The moment, twice a day at most: on the first open of the day the streak greets you with fireworks (14.12.2026,
 * David: "every day I come in, a streak with fireworks"), and when the first real step of the day lights the flame
 * the number climbs. A reward opens on milestone days.
 */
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
  const entry = !enteredToday(s)
  const due = (entry || (st.todayDone && !celebratedToday(s))) && s.onboarded && !quiet
  const [open, setOpen] = useState(false)
  const [shown, setShown] = useState(0)
  useEffect(() => {
    if (!due || open || playerOpen) return
    const t = setTimeout(() => setOpen(true), 700)
    return () => clearTimeout(t)
  }, [due, open, playerOpen])
  useEffect(() => {
    if (!open) return
    // Climb from yesterday's count only when today's step is what lit it; the morning greeting shows the run as it stands.
    const climb = st.todayDone && !celebratedToday(s)
    setShown(climb ? Math.max(0, st.count - 1) : st.count)
    const t = setTimeout(() => setShown(st.count), 650)
    haptic([10, 40, 18])
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])
  if (!open) return null
  const reward = MILESTONES.find((m) => m.days === st.count)
  const close = () => {
    markEntered()
    if (st.todayDone) markCelebrated()
    setOpen(false)
  }
  const fresh = st.count === 0
  return (
    <div className="scele" role="dialog" aria-label={fresh ? 'מתחילים רצף חדש' : `רצף של ${st.count} ימים`} onClick={close}>
      <Fireworks shots={reward || st.count >= 7 ? 6 : 4} />
      <div className="scele__embers" aria-hidden="true">
        {Array.from({ length: 18 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 41) % 100}%`, animationDelay: `${(i % 6) * 0.25}s`, animationDuration: `${2.6 + (i % 5) * 0.4}s` }} />
        ))}
      </div>
      <div className="scele__card" onClick={(e) => e.stopPropagation()}>
        <span className="scele__glow" aria-hidden="true" />
        <Flame size={110} gold={st.best >= 30} />
        {fresh ? (
          <span className="scele__l scele__l--big">היום מתחיל רצף חדש</span>
        ) : (
          <>
            <strong className="scele__n" key={shown}>
              {shown}
            </strong>
            <span className="scele__l">{st.count === 1 ? 'היום הראשון ברצף' : 'ימים ברצף'}</span>
          </>
        )}
        {!st.todayDone && <p className="scele__keep">{fresh ? 'צעד אחד אמיתי היום, וזה היום הראשון.' : 'צעד אחד היום, והרצף ממשיך.'}</p>}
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
          st.next && (
            <p className="scele__next">
              {st.next.days - st.count === 1 ? 'עוד יום אחד' : `עוד ${st.next.days - st.count} ימים`} לפרס הבא: {st.next.title}
            </p>
          )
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
