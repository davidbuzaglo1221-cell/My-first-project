import { enablePush } from '../lib/push'
import { setRemind, type Task } from '../lib/mastery'
import { navigate, parse, useHash } from '../lib/router'
import { store, useStore } from '../lib/store'
import { toast } from './uiState'

const PAGES = [
  { to: '/mastery/day', label: 'היום', is: (n: string, sub?: string) => n === 'mastery' && sub === 'day' },
  { to: '/tomorrow', label: 'מחר', is: (n: string) => n === 'tomorrow' },
  { to: '/texts', label: 'קריאה', is: (n: string) => n === 'texts' },
  { to: '/evening', label: 'ערב', is: (n: string) => n === 'evening' },
]

/** The day's four pages, as one segmented control floating over the photograph. */
export function DayNav() {
  const r = parse(useHash()) as { name: string; sub?: string }
  const i = Math.max(0, PAGES.findIndex((p) => p.is(r.name, r.sub)))
  return (
    <nav className="daynav" aria-label="דפי היום" style={{ ['--i' as string]: i }}>
      <span className="daynav__pill" aria-hidden="true" />
      {PAGES.map((p, k) => (
        <button key={p.to} className={k === i ? 'is-on' : ''} aria-current={k === i ? 'page' : undefined} onClick={() => k !== i && navigate(p.to)}>
          {p.label}
        </button>
      ))}
    </nav>
  )
}

/** A task's time and its reminder bell: tap to turn the notification on or off. */
export function Bell({ t }: { t: Task }) {
  const on = t.remind !== false
  return (
    <button className={`bell ${on ? 'is-on' : ''}`} onClick={() => setRemind(t.id, !on)} aria-pressed={on} aria-label={on ? `תזכורת ב-${t.time} פעילה. לחץ לכיבוי` : `הפעל תזכורת ב-${t.time}`}>
      <svg width="15" height="15" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" fill={on ? 'currentColor' : 'none'} fillOpacity={on ? 0.25 : 0} />
        <path d="M10 20.5a2 2 0 0 0 4 0" />
        {!on && <path d="M4 4l16 16" />}
      </svg>
      <span>{t.time}</span>
    </button>
  )
}

/** Shown when a task has a time but this phone has not allowed notifications yet. */
export function PushHint() {
  const on = useStore((s) => s.push?.on)
  if (on) return null
  return (
    <button
      className="pushhint"
      onClick={async () => {
        const r = await enablePush(store.get().push?.hours ?? [9, 21])
        toast(
          r === 'on'
            ? 'מעולה. התזכורות יגיעו בשעה שבחרת'
            : r === 'install'
              ? 'כדי לקבל תזכורות, פתח את האפליקציה מהאייקון במסך הבית'
              : r === 'denied'
                ? 'ההתראות חסומות. אפשר לפתוח אותן בהגדרות של האייפון'
                : 'לא הצלחנו להפעיל התראות. נסה שוב',
        )
      }}
    >
      <span aria-hidden="true">●</span> להפעיל תזכורות בטלפון
    </button>
  )
}
