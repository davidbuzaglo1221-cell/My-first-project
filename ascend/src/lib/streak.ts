/**
 * The daily streak. A day counts when you did something real in the app: listened or read a chapter,
 * meditated, read your text, closed a task, checked in, trained, saved money. Every seven days in a row
 * earn a shield; a shield silently covers one missed day. Rewards open at fixed milestones.
 */
import { dayKey } from './dates'
import { ACTIVE_DAY_SECONDS } from './insights'
import { store, type AppState } from './store'

const DAY = 86400000
const k = (t: number) => dayKey(new Date(t))

/** Every day with real activity, from the user's own data only. */
export function activeDays(s: AppState): Set<string> {
  const d = new Set<string>()
  for (const [day, sec] of Object.entries(s.log ?? {})) if (sec >= ACTIVE_DAY_SECONDS) d.add(day)
  for (const p of Object.values(s.progress ?? {})) if (p.done && (p.doneAt ?? p.last)) d.add(k(p.doneAt ?? p.last))
  for (const t of Object.values(s.readDone ?? {})) if (typeof t === 'number') d.add(k(t))
  for (const [day, v] of Object.entries(s.mastery?.days ?? {})) if (v?.meditated || v?.closed) d.add(day)
  for (const [day, r] of Object.entries(s.mastery?.texts?.read ?? {})) if (r && (r.m || r.e)) d.add(day)
  for (const t of s.mastery?.tasks ?? []) if (t.done) d.add(k(t.done))
  for (const day of Object.keys(s.checkins ?? {})) d.add(day)
  for (const [day, m] of Object.entries(s.calm ?? {})) if (m > 0) d.add(day)
  for (const day of Object.values(s.program ?? {})) d.add(day)
  for (const w of s.body?.workouts ?? []) d.add(w.day)
  for (const m of s.money?.moves ?? []) d.add(k(m.at))
  for (const h of s.habits ?? []) for (const c of h.checks) d.add(c)
  for (const [day, n] of Object.entries(s.reviewed ?? {})) if (n > 0) d.add(day)
  for (const x of s.mastery?.ladder?.log ?? []) if (x.ok) d.add(k(x.at))
  return d
}

export const MILESTONES: { days: number; title: string; reward: string; icon: 'spark' | 'flame' | 'shield' | 'scene' | 'crown' | 'gem' | 'sun' }[] = [
  { days: 3, title: 'ניצוץ', reward: 'התג הראשון שלך', icon: 'spark' },
  { days: 7, title: 'שבוע של אש', reward: 'מגן רצף ראשון', icon: 'flame' },
  { days: 14, title: 'שבועיים בלי לעצור', reward: 'סצנות מדיטציה חדשות נפתחות', icon: 'scene' },
  { days: 21, title: 'שלושה שבועות', reward: 'שליש מהדרך להרגל אוטומטי', icon: 'shield' },
  { days: 30, title: 'חודש שלם', reward: 'להבה זהובה בבית', icon: 'crown' },
  { days: 50, title: 'חמישים', reward: 'תג יהלום', icon: 'gem' },
  { days: 66, title: 'אוטומטי', reward: '66 יום: הממוצע שבו הרגל נעשה טבעי', icon: 'crown' },
  { days: 100, title: 'מאה ימים', reward: 'התג הנדיר ביותר באפליקציה', icon: 'sun' },
]

export interface StreakDay {
  day: string
  state: 'active' | 'shield' | 'missed' | 'today' | 'future'
}
export interface Streak {
  count: number
  best: number
  todayDone: boolean
  shields: number
  /** Days covered by a shield inside the current run. */
  shielded: string[]
  /** The last 7 days, oldest first. */
  week: StreakDay[]
  next?: (typeof MILESTONES)[number]
  earned: (typeof MILESTONES)[number][]
  /** Days since the last active day before today (1 = yesterday, 0 = never active before today). */
  away: number
  /** Back after two or more empty days, with the run reset: the app welcomes you back instead of counting losses. */
  comeback: boolean
}

/** Walk forward through the days: active days grow the run, a shield covers one missed day, otherwise the run resets. */
export function streakOf(s: AppState, now = Date.now()): Streak {
  const act = activeDays(s)
  const today = k(now)
  const first = [...act].sort()[0]
  let run = 0
  let best = 0
  let shields = 0
  let shielded: string[] = []
  const states = new Map<string, StreakDay['state']>()
  if (first) {
    let t = new Date(first + 'T12:00').getTime()
    const end = new Date(today + 'T12:00').getTime()
    for (; t <= end; t += DAY) {
      const day = k(t)
      if (act.has(day)) {
        run++
        states.set(day, 'active')
        if (run % 7 === 0) shields = Math.min(2, shields + 1)
      } else if (day === today) {
        states.set(day, 'today')
      } else if (run > 0 && shields > 0) {
        shields--
        shielded.push(day)
        states.set(day, 'shield')
      } else {
        run = 0
        shielded = []
        states.set(day, 'missed')
      }
      best = Math.max(best, run)
    }
  }
  const week = Array.from({ length: 7 }, (_, i) => {
    const day = k(now - (6 - i) * DAY)
    return { day, state: states.get(day) ?? (day === today ? 'today' : 'missed') } as StreakDay
  })
  const prev = [...act].filter((d) => d < today).sort().pop()
  const away = prev ? Math.round((new Date(today + 'T12:00').getTime() - new Date(prev + 'T12:00').getTime()) / DAY) : 0
  return {
    away,
    comeback: !act.has(today) && away >= 3 && run === 0 && best >= 2,
    count: run,
    best,
    todayDone: act.has(today),
    shields,
    shielded,
    week,
    next: MILESTONES.find((m) => m.days > run),
    earned: MILESTONES.filter((m) => best >= m.days),
  }
}

/** Has the celebration for today's step already been shown? Kept in the store so it shows once a day. */
export const celebratedToday = (s: AppState) => s.streakSeen === dayKey()
export const markCelebrated = () => store.set({ streakSeen: dayKey() }, { immediate: true })

/** Has today's entry moment (the streak with fireworks on the first open of the day) been shown? */
export const enteredToday = (s: AppState) => s.streakEntry === dayKey()
export const markEntered = () => store.set({ streakEntry: dayKey() }, { immediate: true })
