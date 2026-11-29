import { bookById } from '../content'
import { neighbours, nextChapter, usePlayer, toggle } from '../engine/player'
import { coachNotes } from '../lib/coach'
import { navigate, type Route, tabOf } from '../lib/router'
import { useStore } from '../lib/store'
import { Cover } from './Cover'
import { IconHeadphones, IconLotus, IconNextTrack } from './Icons'
import { PlayGlyph } from './Kit'
import { openPlayer } from './uiState'

/* ---------- the tab bar: five quiet destinations, one line weight, colour marks where you are ---------- */
const sv = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const TIHome = () => (
  <svg {...sv}>
    <path d="M4.5 10.2 12 4l7.5 6.2V19a1 1 0 0 1-1 1H15v-5.5H9V20H5.5a1 1 0 0 1-1-1z" />
  </svg>
)
const TIToday = () => (
  <svg {...sv}>
    <circle cx="12" cy="12" r="3.6" />
    <path d="M12 3.5v1.8M12 18.7v1.8M3.5 12h1.8M18.7 12h1.8M6 6l1.3 1.3M16.7 16.7 18 18M6 18l1.3-1.3M16.7 7.3 18 6" />
  </svg>
)
const TILibrary = () => (
  <svg {...sv}>
    <path d="M5 4.5v15M9 4.5v15M13 5.5l4.6 13.6" />
  </svg>
)
const TICoach = () => (
  <svg {...sv}>
    <path d="M5 18.5V7a2.5 2.5 0 0 1 2.5-2.5h9A2.5 2.5 0 0 1 19 7v6.5a2.5 2.5 0 0 1-2.5 2.5H9z" />
    <path d="M12 7.8c.3 1.6 1 2.3 2.6 2.6-1.6.3-2.3 1-2.6 2.6-.3-1.6-1-2.3-2.6-2.6 1.6-.3 2.3-1 2.6-2.6z" />
  </svg>
)
const TIProgress = () => (
  <svg {...sv}>
    <path d="M4 19.5h16M7 16v-4M12 16V8M17 16v-6.5" />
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
  // A real signal only: the coach has something from your own data to raise.
  const notes = useStore((s) => coachNotes(s).length)
  return (
    <nav className="tabbar tabbar--v23" aria-label="ניווט ראשי">
      {tabs.map(({ id, label, path, Icon }) => {
        const on = active === id
        const go = () => {
          if (on) window.scrollTo({ top: 0, behavior: 'smooth' })
          else navigate(path)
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
              <Icon />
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
