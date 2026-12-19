import { bookById } from '../content'
import { scrollTo as viewTo } from '../lib/scroller'
import { neighbours, nextChapter, usePlayer, toggle } from '../engine/player'
import { navigate, type Route, tabOf } from '../lib/router'
import { Cover } from './Cover'
import { IconHeadphones, IconLotus, IconNextTrack } from './Icons'
import { PlayGlyph } from './Kit'
import { openPlayer } from './uiState'
import { haptic } from '../lib/haptics'

/* ---------- the tab bar: a floating sheet of glass, five destinations, an ember frame around the one you are on ---------- */
type TI = { on: boolean }
const sv = { width: 24, height: 24, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true }
const tint = (on: boolean) => ({ fill: on ? 'currentColor' : 'none', fillOpacity: on ? 0.18 : 0 })
/** The journey: a hand-drawn infinity, molten gold with a light running inside it. There is no finish line. */
const TIInfinity = ({ on }: TI) => (
  <svg {...sv} width={28} height={24} viewBox="0 0 28 24" className="inf">
    <defs>
      <linearGradient id="inf-metal" x1="0" y1="0" x2="28" y2="24" gradientUnits="userSpaceOnUse">
        <stop offset="0" stopColor="#ffe3b0" />
        <stop offset=".45" stopColor="#ffa040" />
        <stop offset="1" stopColor="#e0600a" />
      </linearGradient>
    </defs>
    <path className="inf__base" pathLength={100} d="M14 12c-2.6-3.4-4.6-5.2-7.2-5.2A5.2 5.2 0 0 0 1.6 12a5.2 5.2 0 0 0 5.2 5.2c2.6 0 4.6-1.8 7.2-5.2s4.6-5.2 7.2-5.2a5.2 5.2 0 0 1 5.2 5.2 5.2 5.2 0 0 1-5.2 5.2c-2.6 0-4.6-1.8-7.2-5.2z" stroke={on ? 'url(#inf-metal)' : 'currentColor'} strokeWidth={on ? 2 : 1.6} />
    {on && <path className="inf__run" pathLength={100} d="M14 12c-2.6-3.4-4.6-5.2-7.2-5.2A5.2 5.2 0 0 0 1.6 12a5.2 5.2 0 0 0 5.2 5.2c2.6 0 4.6-1.8 7.2-5.2s4.6-5.2 7.2-5.2a5.2 5.2 0 0 1 5.2 5.2 5.2 5.2 0 0 1-5.2 5.2c-2.6 0-4.6-1.8-7.2-5.2z" stroke="#fff2dc" strokeWidth={1.2} />}
  </svg>
)
/** The library: two books standing, the third leaning on them, each spine with its bands. */
const TIBook = ({ on }: TI) => (
  <svg {...sv}>
    <rect x="3.4" y="6.2" width="4.2" height="14" rx="0.9" {...tint(on)} />
    <path d="M3.4 9.2h4.2M3.4 17.2h4.2" />
    <rect x="8.5" y="3.6" width="4" height="16.6" rx="0.9" {...tint(on)} />
    <path d="M8.5 6.6h4M8.5 17.2h4M10.5 9.6v4.6" />
    <g transform="rotate(-14 16 20.2)">
      <rect x="16" y="7.6" width="4" height="12.6" rx="0.9" {...tint(on)} />
      <path d="M16 10.4h4M16 17.4h4" />
    </g>
  </svg>
)
/** Discipline: the flame you keep alive every day. */
const TIFlame = ({ on }: TI) => (
  <svg {...sv}>
    <path d="M12 3c.9 3.4 5.4 5.6 5.4 10.6a5.4 5.4 0 0 1-10.8 0c0-2.5 1.1-4.3 2.5-5.6 0 2.1 1 3.2 2.1 3.5C10.6 8.3 11.2 5.6 12 3z" {...tint(on)} />
    <path d="M12 20.2a2.2 2.2 0 0 1-2.2-2.2c0-1.4 1.1-2.2 2.2-3.6 1.1 1.4 2.2 2.2 2.2 3.6a2.2 2.2 0 0 1-2.2 2.2z" />
  </svg>
)
/** Achievements: the cup. */
const TITrophy = ({ on }: TI) => (
  <svg {...sv}>
    <path d="M7.5 4h9v5.5a4.5 4.5 0 0 1-9 0z" {...tint(on)} />
    <path d="M7.5 6H4.8v1.3A3 3 0 0 0 7.8 10.3M16.5 6h2.7v1.3a3 3 0 0 1-3 3M12 14v3.5M8.5 20.5h7M9.8 20.5l.5-3h3.4l.5 3" />
  </svg>
)
/** Me: head and shoulders. */
const TIMe = ({ on }: TI) => (
  <svg {...sv}>
    <circle cx="12" cy="8.2" r="3.8" {...tint(on)} />
    <path d="M4.8 20.2a7.2 7.2 0 0 1 14.4 0" />
  </svg>
)

const tabs = [
  { id: 'journey', label: 'המסע', path: '/', Icon: TIInfinity },
  { id: 'library', label: 'הספרייה', path: '/explore', Icon: TIBook },
  { id: 'discipline', label: 'משמעת', path: '/mastery/day', Icon: TIFlame },
  { id: 'achievements', label: 'הישגים', path: '/progress', Icon: TITrophy },
  { id: 'me', label: 'אני', path: '/settings', Icon: TIMe },
] as const

export function TabBar({ route }: { route: Route }) {
  const active = tabOf(route)
  const idx = tabs.findIndex((t) => t.id === active)
  return (
    <nav className="tabbar tabbar--glass" aria-label="ניווט ראשי" style={{ ['--i' as string]: Math.max(0, idx) }}>
      <span className={`tabbar__lens ${idx < 0 ? 'is-off' : ''}`} aria-hidden="true" />
      {tabs.map(({ id, label, path, Icon }) => {
        const on = active === id
        const go = () => {
          haptic(6)
          if (on) return viewTo(0, 'smooth')
          // RTL: a tab further along the bar lies to the left, so the new screen comes in from the left.
          document.documentElement.dataset.dir = tabs.findIndex((t) => t.id === id) > idx ? 'fwd' : 'back'
          navigate(path)
        }
        return (
          <button
            key={id}
            className={`tab tab--${id} ${on ? 'is-on' : ''}`}
            aria-current={on ? 'page' : undefined}
            onClick={go}
            aria-label={label}
          >
            <span className="tab__icon">
              <Icon on={on} />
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
