import { bookById } from '../content'
import { neighbours, nextChapter, usePlayer, toggle } from '../engine/player'
import { coachNotes } from '../lib/coach'
import { navigate, type Route, tabOf } from '../lib/router'
import { useStore } from '../lib/store'
import { Cover } from './Cover'
import { IconHeadphones, IconLotus, IconNextTrack } from './Icons'
import { PlayGlyph } from './Kit'
import { openPlayer } from './uiState'

/* ---------- the tab bar: dark liquid glass, five destinations, an emerald light under the one you are on ---------- */
type TI = { on: boolean }
const sv = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const tint = (on: boolean) => ({ fill: on ? 'currentColor' : 'none', fillOpacity: on ? 0.18 : 0 })
/** Home: the house, its door. */
const TIHome = ({ on }: TI) => (
  <svg {...sv}>
    <path d="M4 10.6 12 4.2l8 6.4v8.2a1.7 1.7 0 0 1-1.7 1.7h-3.1v-4.6a1.4 1.4 0 0 0-1.4-1.4h-3.6a1.4 1.4 0 0 0-1.4 1.4v4.6H5.7A1.7 1.7 0 0 1 4 18.8z" {...tint(on)} />
  </svg>
)
/** Today: the sun rising over the line. */
const TIToday = ({ on }: TI) => (
  <svg {...sv}>
    <path d="M7.3 16.6a4.7 4.7 0 0 1 9.4 0" {...tint(on)} />
    <path d="M3.5 16.6h17M8.6 20h6.8M12 6.2v2.1M6 8.8l1.5 1.5M18 8.8l-1.5 1.5" />
  </svg>
)
/** Library: three spines, the last one leaning. */
const TILibrary = ({ on }: TI) => (
  <svg {...sv}>
    <rect x="4" y="5" width="3.6" height="15" rx="1.1" {...tint(on)} />
    <rect x="9.4" y="3.8" width="3.6" height="16.2" rx="1.1" {...tint(on)} />
    <path d="m15.1 6.6 3-.8a.9.9 0 0 1 1.1.6l3.3 12.4a.9.9 0 0 1-.6 1.1l-3 .8a.9.9 0 0 1-1.1-.6L14.5 7.7a.9.9 0 0 1 .6-1.1z" transform="translate(-1.2 0)" {...tint(on)} />
  </svg>
)
/** Coach: a conversation with a spark inside. */
const TICoach = ({ on }: TI) => (
  <svg {...sv}>
    <path d="M4.5 6.6A2.6 2.6 0 0 1 7.1 4h9.8a2.6 2.6 0 0 1 2.6 2.6v7.2a2.6 2.6 0 0 1-2.6 2.6h-6.1l-4.2 3.4v-3.4a2.6 2.6 0 0 1-2.1-2.6z" {...tint(on)} />
    <path d="M12 7.1c.3 1.6.9 2.2 2.5 2.5-1.6.3-2.2.9-2.5 2.5-.3-1.6-.9-2.2-2.5-2.5 1.6-.3 2.2-.9 2.5-2.5z" fill="currentColor" stroke="none" />
  </svg>
)
/** Progress: three rising bars. */
const TIProgress = ({ on }: TI) => (
  <svg {...sv}>
    <rect x="4.2" y="13" width="3.6" height="7" rx="1.2" {...tint(on)} />
    <rect x="10.2" y="9" width="3.6" height="11" rx="1.2" {...tint(on)} />
    <rect x="16.2" y="4.6" width="3.6" height="15.4" rx="1.2" {...tint(on)} />
  </svg>
)

const tabs = [
  { id: 'home', label: 'בית', path: '/', Icon: TIHome },
  { id: 'today', label: 'היום', path: '/mastery/day', Icon: TIToday },
  { id: 'library', label: 'ספרייה', path: '/explore', Icon: TILibrary },
  { id: 'coach', label: 'מאמן', path: '/coach', Icon: TICoach },
  { id: 'progress', label: 'התקדמות', path: '/progress', Icon: TIProgress },
] as const

export function TabBar({ route }: { route: Route }) {
  const active = tabOf(route)
  const idx = tabs.findIndex((t) => t.id === active)
  // A real signal only: the coach has something from your own data to raise.
  const notes = useStore((s) => coachNotes(s).length)
  return (
    <nav className="tabbar tabbar--glass" aria-label="ניווט ראשי" style={{ ['--i' as string]: Math.max(0, idx) }}>
      <span className={`tabbar__lens ${idx < 0 ? 'is-off' : ''}`} aria-hidden="true" />
      {tabs.map(({ id, label, path, Icon }) => {
        const on = active === id
        const go = () => {
          if (on) window.scrollTo({ top: 0, behavior: 'smooth' })
          else navigate(path)
          try {
            navigator.vibrate?.(5)
          } catch {
            /* no haptics here */
          }
        }
        return (
          <button
            key={id}
            className={`tab tab--${id} ${on ? 'is-on' : ''}`}
            aria-current={on ? 'page' : undefined}
            onClick={go}
            aria-label={id === 'coach' && notes ? `מאמן, ${notes} דברים לדבר עליהם` : label}
          >
            <span className="tab__icon">
              <Icon on={on} />
              {id === 'coach' && notes > 0 && !on && <i className="tab__dot" aria-hidden="true" />}
            </span>
            <span className="tab__label">{label}</span>
          </button>
        )
      })}
    </nav>
  )
}

export function MiniPlayer() {
  const p = usePlayer()
  if (!p.track) return null
  const book = p.track.bookId ? bookById[p.track.bookId] : undefined
  const ratio = p.duration ? p.position / p.duration : 0
  const playing = p.status === 'playing'
  return (
    <div className="mini2" role="region" aria-label="נגן">
      <button className="mini2__open" onClick={openPlayer} aria-label={`פתח נגן: ${p.track.title}`}>
        {book ? <Cover book={book} size="xs" /> : <span className="mini2__file">{p.track.kind === 'calm' ? <IconLotus size={16} /> : <IconHeadphones size={16} />}</span>}
        <span className="mini2__text">
          <span className="mini2__title">{p.track.title}</span>
          <span className="mini2__sub">{p.track.subtitle}</span>
        </span>
      </button>
      <button className="mini2__btn" onClick={toggle} aria-label={playing ? 'השהה' : 'נגן'}>
        <PlayGlyph playing={playing} size={22} />
      </button>
      <button className="mini2__btn" onClick={nextChapter} aria-label="פרק הבא" disabled={!neighbours(p.track.id).next}>
        <IconNextTrack size={22} />
      </button>
      <span className="mini2__bar" aria-hidden="true">
        <i style={{ transform: `scaleX(${ratio})` }} />
      </span>
    </div>
  )
}
