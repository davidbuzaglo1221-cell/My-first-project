import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { books } from '../content'
import { TOPIC_GROUPS } from '../content/topics'
import { bookById } from '../content'
import { navigate, type Route } from '../lib/router'
import { AreaIcon, IconSearch } from './Icons'
import { useUI, setMenu } from './uiState'
import { useStore } from '../lib/store'
import { todayChecks } from '../lib/daily'
import { meditatedToday, readToday, readWhenNow } from '../lib/mastery'

/* One quiet line icon per destination: 20px, 1.5 stroke, same grid as the rest of the app. */
const sv = (d: ReactNode) => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {d}
  </svg>
)
const ICON: Record<string, ReactNode> = {
  home: sv(<path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1h-4.5v-5h-5v5H5a1 1 0 0 1-1-1z" />),
  day: sv(<><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4" /></>),
  hub: sv(<><circle cx="7" cy="7" r="3" /><circle cx="17" cy="7" r="3" /><circle cx="7" cy="17" r="3" /><circle cx="17" cy="17" r="3" /></>),
  tomorrow: sv(<><rect x="4" y="5" width="16" height="15" rx="2.5" /><path d="M4 10h16M9 3v4M15 3v4M10.5 15h5M13.5 13l2 2-2 2" /></>),
  texts: sv(<path d="M6 4h9l3 3v13H6zM9 10h6M9 13.5h6M9 17h4" />),
  evening: sv(<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" />),
  progress: sv(<path d="M4 19h16M7 16v-4M12 16V8M17 16v-7" />),
  coach: sv(<path d="M12 3.5 13.8 9l5.7 1.5-5.7 1.6L12 17.5l-1.8-5.4L4.5 10.5 10.2 9z" />),
  growth: sv(<><circle cx="12" cy="12" r="8" /><circle cx="12" cy="12" r="4.5" /><circle cx="12" cy="12" r="1" fill="currentColor" /></>),
  mastery: sv(<><path d="M12 3 5 6v5.5c0 4.3 3 7.7 7 9.5 4-1.8 7-5.2 7-9.5V6z" /></>),
  urge: sv(<><rect x="5.5" y="10.5" width="13" height="9.5" rx="2" /><path d="M8.5 10.5V8a3.5 3.5 0 0 1 7 0v2.5M12 14.5v2" /></>),
  discipline: sv(<path d="M4 19h4v-4h4v-4h4V7h4" />),
  screen: sv(<><rect x="7" y="3" width="10" height="18" rx="2.5" /><path d="M11 18h2" /></>),
  sleep: sv(<><path d="M17 15.5A6.5 6.5 0 0 1 8.5 7a6.5 6.5 0 1 0 8.5 8.5z" /><path d="M15 4h3l-3 3.5h3" /></>),
  freedom: sv(<><path d="M12 20c-4 0-7.5-2.5-8.5-6 2.5 0 5 1 6.5 3M12 20c4 0 7.5-2.5 8.5-6-2.5 0-5 1-6.5 3M12 20c-2-2-3-4.5-3-7s1.3-5 3-7c1.7 2 3 4.5 3 7s-1 5-3 7z" /></>),
  checkin: sv(<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" />),
  speech: sv(<><rect x="9" y="3.5" width="6" height="11" rx="3" /><path d="M6 11.5a6 6 0 0 0 12 0M12 17.5V21" /></>),
  situation: sv(<><path d="M5 18.5V6.5A2.5 2.5 0 0 1 7.5 4h9A2.5 2.5 0 0 1 19 6.5v6a2.5 2.5 0 0 1-2.5 2.5H9z" /><path d="M10.5 8.5a1.7 1.7 0 1 1 2.3 1.6c-.5.2-.8.6-.8 1.1M12 13h0" /></>),
  library: sv(<path d="M5 4v16M9.5 4v16M14 5l4.5 14.5" />),
  notes: sv(<><path d="M6 3.5h11a1 1 0 0 1 1 1v15a1 1 0 0 1-1 1H6z" /><path d="M9 3.5v17M12 8h3.5M12 11.5h3.5" /></>),
  voices: sv(<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2" />),
  journey: sv(<><path d="M6 20c0-4 4-4 6-7s1-6 6-9" /><circle cx="6" cy="20" r="1.6" /><path d="M15.5 3.5h3v3" /></>),
  flame: sv(<path d="M12 3c1 3.5 5 5.5 5 10.5a5 5 0 0 1-10 0c0-2.3 1-4 2.3-5.3 0 2 1 3 2 3.3-.6-3 0-6 .7-8.5z" />),
  grid: sv(<><rect x="4" y="4" width="7" height="7" rx="2" /><rect x="13" y="4" width="7" height="7" rx="2" /><rect x="4" y="13" width="7" height="7" rx="2" /><rect x="13" y="13" width="7" height="7" rx="2" /></>),
  body: sv(<path d="M3.5 12h2M18.5 12h2M6 8.5v7M18 8.5v7M8.5 10v4M15.5 10v4M8.5 12h7" />),
  wealth: sv(<><ellipse cx="12" cy="7" rx="6.5" ry="2.6" /><path d="M5.5 7v5c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6V7M5.5 12v5c0 1.4 2.9 2.6 6.5 2.6s6.5-1.2 6.5-2.6v-5" /></>),
  history: sv(<><path d="M4 12a8 8 0 1 0 2.4-5.7L4 8.5" /><path d="M4 4.5v4h4M12 8v4.5l3 2" /></>),
  settings: sv(<><circle cx="12" cy="12" r="3" /><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M5.5 18.5l1.7-1.7M16.8 7.2l1.7-1.7" /></>),
}

export interface MenuItem {
  id: string
  title: string
  to: string
  icon: ReactNode
  hint?: string
}
export interface MenuGroup {
  id: string
  title: string
  items: MenuItem[]
}

const topic = (id: string, title?: string): MenuItem => {
  const t = TOPIC_GROUPS.flatMap((g) => g.topics).find((x) => x.id === id)!
  return { id, title: title ?? t.title, to: t.to, icon: t.category ? <AreaIcon id={t.category} size={20} /> : ICON[id] }
}

/** Every real destination once, grouped the way a person thinks about their life. Built from the existing topics: nothing invented, nothing doubled. */
const ALL_MENU: MenuGroup[] = [
  {
    id: 'journey',
    title: 'המסע שלי',
    items: [
      { id: 'home', title: 'הבית', to: '/', icon: ICON.home },
      { id: 'day', title: 'היום שלי', to: '/mastery/day', icon: ICON.day, hint: 'משימות, מדיטציה' },
      { id: 'hub', title: 'הכל במקום אחד', to: '/hub', icon: ICON.hub },
      { id: 'texts', title: 'הטקסט שלי', to: '/texts', icon: ICON.texts, hint: 'בוקר וערב' },
      { id: 'tomorrow', title: 'מחר', to: '/tomorrow', icon: ICON.tomorrow },
      { id: 'evening', title: 'סיכום ערב', to: '/evening', icon: ICON.evening },
      { id: 'progress', title: 'ההתקדמות שלי', to: '/progress', icon: ICON.progress },
      { id: 'streak', title: 'הרצף שלי', to: '/streak', icon: ICON.flame, hint: 'פרסים' },
      { id: 'history', title: 'היסטוריית פעילות', to: '/history', icon: ICON.history },
      { id: 'growth', title: 'מטרות והרגלים', to: '/growth', icon: ICON.growth },
      { id: 'coach', title: 'עוזר אישי', to: '/coach', icon: ICON.coach },
      { id: 'more', title: 'כל העולמות', to: '/more', icon: ICON.grid, hint: 'בתמונות' },
    ],
  },
  {
    id: 'mastery',
    title: 'שליטה והתפתחות',
    items: [topic('hub', 'מרכז השליטה'), topic('urge'), topic('discipline'), topic('screen')].map((x) => (x.id === 'hub' ? { ...x, id: 'mastery', icon: ICON.mastery } : x)),
  },
  {
    id: 'body',
    title: 'גוף ונפש',
    items: [
      { id: 'body', title: 'כושר ואנרגיה', to: '/body', icon: ICON.body, hint: 'אימונים, מים' },
      topic('freedom', 'מדיטציות · מהישרדות לחופש'),
      topic('sleep'),
      topic('checkin'),
      topic('mindset'),
    ],
  },
  {
    id: 'knowledge',
    title: 'ידע ולמידה',
    items: [
      { id: 'journey', title: 'מפת המסע', to: '/journey', icon: ICON.journey, hint: '7 רמות' },
      { ...topic('library'), hint: `${books.length} ספרים` },
      topic('psychology'),
      topic('productivity'),
      topic('leadership'),
      topic('situation'),
      topic('notes'),
    ],
  },
  {
    id: 'presence',
    title: 'נוכחות ותקשורת',
    items: [topic('speech'), topic('confidence'), topic('communication'), topic('attraction'), topic('intimacy')],
  },
  {
    id: 'money',
    title: 'כסף והצלחה',
    items: [{ id: 'wealth', title: 'כסף וחיסכון', to: '/wealth', icon: ICON.wealth, hint: 'מטרה, מכירות' }, topic('money'), topic('persuasion')],
  },
  {
    id: 'app',
    title: 'האפליקציה',
    items: [
      { id: 'voices', title: 'קריינים', to: '/voices', icon: ICON.voices },
      { id: 'settings', title: 'הגדרות', to: '/settings', icon: ICON.settings },
    ],
  },
]

/**
 * What the drawer shows: only what moves you forward every day. Everything else is one search or
 * "כל העולמות" away, never gone.
 */
const item = (id: string) => ALL_MENU.flatMap((g) => g.items).find((i) => i.id === id)!
export const MENU: MenuGroup[] = [
  { id: 'daily', title: 'כל יום', items: [item('texts'), item('evening'), item('tomorrow'), item('coach')] },
  { id: 'growth', title: 'משמעת', items: [{ ...item('discipline'), title: 'האתגרים והמשמעת', hint: 'הרגלים, המילה שלך' }, item('streak'), item('growth'), item('history')] },
  { id: 'body', title: 'גוף ונפש', items: [item('freedom'), item('body'), item('sleep')] },
  { id: 'learn', title: 'ידע', items: [item('journey'), { ...item('notes'), title: 'היומן האישי', hint: 'המחברת' }, item('situation')] },
  { id: 'app', title: 'עוד', items: [item('more'), item('voices')] },
]

/** Which menu row is "you are here": the exact page, or the world a book or category belongs to. */
export function activeItem(r: Route): string | undefined {
  const all = MENU.flatMap((g) => g.items)
  const by = (to: string) => all.find((i) => i.to === to)?.id
  switch (r.name) {
    case 'home':
      return 'home'
    case 'mastery':
      return by(r.sub ? `/mastery/${r.sub}` : '/mastery')
    case 'category':
      return by(`/explore/${r.id}`)
    case 'book':
    case 'read':
    case 'quiz':
    case 'ask': {
      const b = bookById[r.id]
      return (b && by(`/explore/${b.category}`)) || 'library'
    }
    case 'explore':
    case 'library':
      return 'library'
    case 'journey':
      return 'journey'
    case 'breathe':
      return 'freedom'
    case 'morning':
      return 'day'
    case 'pause':
      return 'screen'
    case 'path':
      return 'growth'
    case 'notes':
      return 'notes'
    case 'situation':
      return 'situation'
    case 'coach':
      return 'coach'
    default:
      return by(`/${r.name}`)
  }
}

/** The two-line button. It lives in the start corner of every screen; when a screen already has its own button there, it takes the other corner. */
export function MenuButton({ hash }: { hash: string }) {
  const ref = useRef<HTMLButtonElement>(null)
  const [side, setSide] = useState<'start' | 'end'>('start')
  const { menuOpen } = useUI()
  // A quiet dot while any of today's must-dos (meditation, the text, a chapter) is still waiting.
  const due = useStore((s) => {
    const c = todayChecks(s)
    return !(meditatedToday(s) || c.practice) || !readToday(s, readWhenNow()) || !c.chapter
  })
  useLayoutEffect(() => {
    const me = ref.current
    if (!me) return
    const busy = (x0: number, x1: number) =>
      Array.from(document.querySelectorAll<HTMLElement>('.view button, .view a, .homebar button')).some((el) => {
        if (el.offsetParent === null) return false
        const b = el.getBoundingClientRect()
        return b.width > 0 && b.top < 72 && b.bottom > 8 && b.left < x1 && b.right > x0
      })
    const w = Math.min(window.innerWidth, 520)
    const off = (window.innerWidth - w) / 2
    // RTL: the start corner is on the right.
    setSide(busy(off + w - 76, off + w) && !busy(off, off + 76) ? 'end' : 'start')
  }, [hash])
  return (
    <button
      ref={ref}
      className={`menubtn menubtn--${side}`}
      onClick={() => setMenu(true)}
      aria-label="תפריט"
      aria-expanded={menuOpen}
      aria-controls="drawer"
    >
      <i />
      <i />
      {due && <span className="menubtn__dot" aria-hidden="true" />}
    </button>
  )
}

/** The side drawer: every world, grouped, searchable, the current one marked. Slides in from the right (RTL), closes by tapping outside, the close button, Escape or a swipe. */
export function Drawer({ route }: { route: Route }) {
  const { menuOpen: open } = useUI()
  const [q, setQ] = useState('')
  const panel = useRef<HTMLElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const drag = useRef<{ x: number; y: number; dx: number; lock?: 'x' | 'y' } | null>(null)
  const here = activeItem(route)

  useEffect(() => {
    if (!open) return
    close.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false)
    window.addEventListener('keydown', onKey)
    const html = document.documentElement
    const prev = html.style.overflow
    html.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      html.style.overflow = prev
      setQ('')
    }
  }, [open])

  // Bring the current row into view when the drawer opens.
  useEffect(() => {
    if (!open) return
    panel.current?.querySelector('.drawer__row.is-here')?.scrollIntoView({ block: 'center' })
  }, [open])

  const query = q.trim()
  const groups = (query ? ALL_MENU : MENU).map((g) => ({
    ...g,
    items: g.items.filter((i) => !query || i.title.includes(query) || g.title.includes(query) || (i.hint ?? '').includes(query)),
  })).filter((g) => g.items.length)

  const go = (to: string) => {
    setMenu(false)
    navigate(to)
  }

  const onStart = (e: React.TouchEvent) => {
    const t = e.touches[0]
    drag.current = { x: t.clientX, y: t.clientY, dx: 0 }
  }
  const onMove = (e: React.TouchEvent) => {
    const d = drag.current
    if (!d || !panel.current) return
    const t = e.touches[0]
    const dx = t.clientX - d.x
    const dy = t.clientY - d.y
    if (!d.lock && Math.abs(dx) + Math.abs(dy) > 8) d.lock = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y'
    if (d.lock !== 'x') return
    d.dx = Math.max(0, dx)
    panel.current.style.transition = 'none'
    panel.current.style.transform = `translateX(${d.dx}px)`
  }
  const onEnd = () => {
    const d = drag.current
    drag.current = null
    if (!panel.current) return
    panel.current.style.transition = ''
    panel.current.style.transform = ''
    if (d?.lock === 'x' && d.dx > 70) setMenu(false)
  }

  return (
    <div className={`drawer ${open ? 'is-open' : ''}`} aria-hidden={!open} inert={!open || undefined}>
      <div className="drawer__scrim" onClick={() => setMenu(false)} />
      <nav id="drawer" ref={panel} className="drawer__panel" aria-label="כל הנושאים" onTouchStart={onStart} onTouchMove={onMove} onTouchEnd={onEnd} onTouchCancel={onEnd}>
        <header className="drawer__head">
          <span className="drawer__brand">
            <span className="drawer__kicker">מרכז השליטה</span>
            <strong>המסע שלי</strong>
          </span>
          <button ref={close} className="drawer__close" onClick={() => setMenu(false)} aria-label="סגירת התפריט">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
              <path d="M6 6l12 12M18 6 6 18" />
            </svg>
          </button>
        </header>
        <label className="drawer__search">
          <IconSearch size={16} />
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="חיפוש נושא" aria-label="חיפוש נושא" enterKeyHint="search" />
        </label>
        <div className="drawer__scroll">
          {groups.length === 0 && <p className="drawer__empty">לא נמצא נושא בשם הזה.</p>}
          {groups.map((g) => (
            <section key={g.id} className="drawer__group" aria-label={g.title}>
              <h2>{g.title}</h2>
              <ul>
                {g.items.map((i) => (
                  <li key={i.id}>
                    <button className={`drawer__row ${i.id === here ? 'is-here' : ''}`} aria-current={i.id === here ? 'page' : undefined} onClick={() => go(i.to)}>
                      <span className="drawer__ic">{i.icon}</span>
                      <span className="drawer__t">{i.title}</span>
                      {i.hint && <small>{i.hint}</small>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </nav>
    </div>
  )
}
