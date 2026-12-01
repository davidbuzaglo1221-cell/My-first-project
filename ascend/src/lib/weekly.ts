import { lessonIndex } from '../content'
import { addDays, dayKey, lastNDays } from './dates'
import { isActiveDay } from './insights'
import { HABIT_DAYS, habitStrength } from './learn'
import type { AppState } from './store'

/**
 * The weekly review: what you did in the last seven days, next to the seven before.
 * Monitoring your own progress is one of the strongest levers on reaching a goal
 * (Harkin et al., 2016, meta-analysis of 138 studies), and it works best when it is
 * concrete, recorded, and compared with yourself, never with others.
 */
export interface WeekRow {
  id: 'chapters' | 'minutes' | 'days' | 'exercises' | 'calm' | 'habitDays'
  label: string
  now: number
  before: number
}

export interface HabitWeek {
  id: string
  text: string
  cue?: string
  now: number
  before: number
  days: number
  ratio: number
  automatic: boolean
  /** Done more this week than last, or at least five of seven days. */
  stronger: boolean
}

const keysOf = (end: Date) => lastNDays(7, end).map(dayKey)
const inWeek = (t: number | undefined, end: Date) => {
  if (!t) return false
  const to = new Date(end)
  to.setHours(23, 59, 59, 999)
  const from = addDays(to, -7).getTime()
  return t > from && t <= to.getTime()
}

export function weekReview(s: AppState, today = new Date()) {
  const prev = addDays(today, -7)
  const span = (end: Date) => {
    const keys = keysOf(end)
    return {
      chapters: Object.entries(s.progress).filter(([id, p]) => p.done && lessonIndex[id] && inWeek(p.doneAt, end)).length,
      minutes: Math.round(keys.reduce((a, k) => a + (s.log[k] ?? 0), 0) / 60),
      days: keys.filter((k) => isActiveDay(s, k)).length,
      exercises: Object.values(s.actions).filter((t) => inWeek(t, end)).length,
      calm: Math.round(keys.reduce((a, k) => a + (s.calm?.[k] ?? 0), 0)),
      habitDays: s.habits.filter((h) => !h.archived).reduce((a, h) => a + h.checks.filter((c) => keys.includes(c)).length, 0),
    }
  }
  const a = span(today)
  const b = span(prev)
  const rows: WeekRow[] = [
    { id: 'chapters', label: 'פרקים שסיימת', now: a.chapters, before: b.chapters },
    { id: 'minutes', label: 'דקות של למידה', now: a.minutes, before: b.minutes },
    { id: 'days', label: 'ימים פעילים מתוך 7', now: a.days, before: b.days },
    { id: 'exercises', label: 'תרגילים שעשית', now: a.exercises, before: b.exercises },
    { id: 'calm', label: 'דקות של שקט ונשימה', now: a.calm, before: b.calm },
    { id: 'habitDays', label: 'סימונים של הרגלים', now: a.habitDays, before: b.habitDays },
  ]
  const nowKeys = keysOf(today)
  const prevKeys = keysOf(prev)
  const habits: HabitWeek[] = s.habits
    .filter((h) => !h.archived)
    .map((h) => {
      const now = h.checks.filter((c) => nowKeys.includes(c)).length
      const before = h.checks.filter((c) => prevKeys.includes(c)).length
      const st = habitStrength(h.checks)
      return { id: h.id, text: h.text, cue: h.cue, now, before, ...st, stronger: now > 0 && (now > before || now >= 5) }
    })
    .sort((x, y) => Number(y.stronger) - Number(x.stronger) || y.now - y.before - (x.now - x.before) || y.days - x.days)
  // Rows with nothing in either week stay out: the review shows only what really happened.
  const shown = rows.filter((r) => r.now || r.before)
  const empty = shown.length === 0 && habits.every((h) => !h.now && !h.before)
  return { rows: shown, habits, stronger: habits.filter((h) => h.stronger).length, empty, total: HABIT_DAYS }
}
