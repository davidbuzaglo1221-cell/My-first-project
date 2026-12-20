import { IconChevron } from '../ui/Icons'
import { useEffect, useRef } from 'react'
import { journey, type Level, type Stage } from '../lib/journey'
import { useStore } from '../lib/store'
import { IconCheck, IconPlay } from '../ui/Icons'
import { startLesson } from '../ui/Kit'
import { toast } from '../ui/uiState'
import tones from '../content/photoTones.json'

/** The winding line: each stage sits a little to one side of the last, like a trail up a slope. */
const SWAY = [0, 0.55, 0.9, 0.55, 0, -0.55, -0.9, -0.55]
const STEP = 104

function Trail({ level }: { level: Level }) {
  // The stage you are on moves to one side, so its card has the room on the other.
  let y = 40
  const pts = level.stages.map((st, i) => {
    const sway = SWAY[(st.n - 1) % SWAY.length]
    const x = st.state === 'current' ? (sway > 0 || (sway === 0 && st.n % 2) ? 76 : 24) : 50 + sway * 28
    if (i > 0) y += STEP + (level.stages[i - 1].state === 'current' ? 44 : 0)
    return { x, y, st }
  })
  const d = pts.map((p, i) => (i === 0 ? `M${p.x} ${p.y}` : `C${pts[i - 1].x} ${(pts[i - 1].y + p.y) / 2} ${p.x} ${(pts[i - 1].y + p.y) / 2} ${p.x} ${p.y}`)).join(' ')
  const doneUpTo = pts.filter((p) => p.st.done).length
  const lit = pts.slice(0, Math.min(pts.length, doneUpTo + 1))
  const dLit = lit.map((p, i) => (i === 0 ? `M${p.x} ${p.y}` : `C${lit[i - 1].x} ${(lit[i - 1].y + p.y) / 2} ${p.x} ${(lit[i - 1].y + p.y) / 2} ${p.x} ${p.y}`)).join(' ')
  const h = pts[pts.length - 1].y + 40
  return (
    <div className="jtrail" style={{ height: h }}>
      <svg className="jtrail__svg" viewBox={`0 0 100 ${h}`} preserveAspectRatio="none" aria-hidden="true">
        <path d={d} className="jtrail__path" vectorEffect="non-scaling-stroke" />
        {lit.length > 1 && <path d={dLit} className="jtrail__lit" vectorEffect="non-scaling-stroke" />}
      </svg>
      {pts.map((p) => (
        <Node key={p.st.id} st={p.st} x={p.x} y={p.y} />
      ))}
    </div>
  )
}

function Node({ st, x, y }: { st: Stage; x: number; y: number }) {
  const go = () => (st.state === 'locked' ? toast('השלב נפתח אחרי השלב שלפניו. כל הספרייה פתוחה לך תמיד') : startLesson(st.id))
  const side = x > 55 ? 'is-left' : x < 45 ? 'is-right' : 'is-center'
  return (
    <div className={`jnode jnode--${st.state} ${side}`} style={{ left: `${x}%`, top: y }} data-current={st.state === 'current' || undefined}>
      <button className="jnode__tile" onClick={go} aria-label={`שלב ${st.n}: ${st.title}, ${st.book}${st.done ? ', הושלם' : st.state === 'locked' ? ', נעול' : ''}`}>
        {st.done ? <IconCheck size={20} /> : st.state === 'current' ? <IconPlay size={18} /> : <span>{st.n}</span>}
      </button>
      {st.state === 'current' ? (
        <button className="jnode__card" onClick={go}>
          <small>השלב הבא · {st.book}</small>
          <strong>{st.title}</strong>
          <span>להתחיל <IconChevron size={16} className="chev" /></span>
        </button>
      ) : (
        <span className="jnode__label">{st.title}</span>
      )}
    </div>
  )
}

function LevelHead({ l }: { l: Level }) {
  return (
    <header className={`jlevel ${l.complete ? 'is-complete' : ''}`} style={{ background: (tones as Record<string, string>)[l.img] }}>
      <img src={`photos/${l.img}.webp`} alt="" loading="lazy" decoding="async" style={l.pos ? { objectPosition: l.pos } : undefined} />
      <span className="jlevel__k">רמה {l.n}</span>
      <strong className="jlevel__t">{l.title}</strong>
      <span className="jlevel__s">{l.subtitle}</span>
      <span className="jlevel__p">
        <span className="jlevel__bar">
          <i style={{ width: `${(l.done / l.stages.length) * 100}%` }} />
        </span>
        {l.done}/{l.stages.length}
      </span>
      <span className={`jbadge ${l.complete ? 'is-on' : ''}`} aria-label={l.complete ? 'תג הושג' : 'תג בסוף הרמה'}>
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 2.8 19 6v5.6c0 4.4-3 7.8-7 9.6-4-1.8-7-5.2-7-9.6V6z" />
          <path d="m8.8 12 2.2 2.2 4.4-4.6" />
        </svg>
      </span>
    </header>
  )
}

export function JourneyScreen() {
  const s = useStore((x) => x)
  const j = journey(s)
  const root = useRef<HTMLDivElement>(null)
  // Open where you are: the current stage in the middle of the screen.
  useEffect(() => {
    const el = root.current?.querySelector('[data-current]') as HTMLElement | null
    if (el && j.done > 0) setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 350)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="screen jmap" ref={root}>
      <header className="jhero">
        <img src="photos/climb.webp" alt="" decoding="async" fetchPriority="high" />
        <div className="jhero__text">
          <span className="jhero__k">מפת המסע</span>
          <h1>שלב אחרי שלב</h1>
          <ul className="jhero__stats">
            <li>
              <strong>{j.done}</strong>
              <span>מתוך {j.total} שלבים</span>
            </li>
            <li>
              <strong>{j.level}</strong>
              <span>רמה</span>
            </li>
            <li>
              <strong>{j.badges}</strong>
              <span>תגים</span>
            </li>
          </ul>
        </div>
      </header>
      {j.levels.map((l) => (
        <section key={l.id} className="jsection" aria-label={`רמה ${l.n}: ${l.title}`}>
          <LevelHead l={l} />
          <Trail level={l} />
        </section>
      ))}
      <p className="jend">בסוף המסע: כל שבעת התגים. כל הספרייה פתוחה לך גם מחוץ למפה.</p>
    </div>
  )
}

/** A small card that leads into the map from home and from the library. */
export function JourneyCard() {
  const s = useStore((x) => x)
  const j = journey(s)
  const lvl = j.levels.find((l) => l.n === j.level)!
  return (
    <button className="jcard" onClick={() => (location.hash = '#/journey')} style={{ background: (tones as Record<string, string>)[lvl.img] }}>
      <img src={`photos/${lvl.img}.webp`} alt="" loading="lazy" decoding="async" style={lvl.pos ? { objectPosition: lvl.pos } : undefined} />
      <span className="jcard__k">מפת המסע · רמה {j.level}</span>
      <strong>{j.current ? j.current.title : 'השלמת את כל המסע'}</strong>
      <small>{j.current ? `שלב ${j.current.n} מתוך ${j.total} · ${j.current.book}` : `${j.badges} תגים`}</small>
      <span className="jcard__bar" aria-hidden="true">
        <i style={{ width: `${(j.done / j.total) * 100}%` }} />
      </span>
    </button>
  )
}
