import { addDays, dayKey } from './dates'
/**
 * Urges: what the user writes down when an urge shows up, and the patterns in it. Lives only inside the encrypted
 * vault. Language is non-judging: an urge that was acted on is information, not failure.
 */
export interface UrgeEntry {
  id: string
  at: number
  area: string // what the user chose to work on, in their words
  intensity: number // 1-10 before
  after?: number // 1-10 after the delay
  feeling?: string
  states: string[] // tired, bored, stressed, alone...
  trigger?: string
  delayed?: number // minutes of urge surfing actually done (measured by the timer)
  alternative?: string
  outcome: 'passed' | 'acted' | 'open'
  note?: string
}
export interface UrgeVault {
  goals: string[]
  entries: UrgeEntry[]
  /** "30 יום חופשי": what you quit, why, your plan for the hard moment, and each day's honest check. */
  reset?: ResetPlan
}
export interface ResetPlan {
  start: string // day key of day 1
  targets: string[]
  why: string[] // the three answers
  plan?: string // "when..., I..."
  days: Record<string, Record<string, 'clean' | 'slip'>> // day key -> target -> result
  steps: number[] // program days whose step was done
}

export const STATES = ['עייף', 'משועמם', 'לחוץ', 'לבד', 'עצוב', 'כועס', 'בלילה במיטה', 'אחרי גלילה']
export const ALTERNATIVES = ['לצאת מהחדר לשתי דקות', 'עשר שכיבות סמיכה', 'מקלחת קרה קצרה', 'להתקשר למישהו', 'הליכה קצרה בחוץ', 'נשימה 4-6 לשלוש דקות', 'לכתוב מה אני מרגיש עכשיו', 'להניח את הטלפון בחדר אחר']
export const GOAL_SUGGESTIONS = ['פחות צפייה בפורנוגרפיה', 'פחות גלילה לתוכן מיני', 'לעצור התנהגות כפייתית', 'להתמודד עם דחפים בלילה', 'שליטה עצמית לפי הערכים שלי']

const hourBand = (h: number) => (h < 6 ? 'לילה (00-06)' : h < 12 ? 'בוקר (06-12)' : h < 18 ? 'צהריים (12-18)' : h < 22 ? 'ערב (18-22)' : 'לילה מאוחר (22-24)')

/** Patterns from real entries only. Nothing is shown before there is enough to say something honest. */
export function urgePatterns(v: UrgeVault, now = Date.now()) {
  const week = v.entries.filter((e) => now - e.at < 7 * 86400000)
  const all = v.entries
  const count = <T extends string>(xs: T[]) => Object.entries(xs.reduce<Record<string, number>>((a, x) => ((a[x] = (a[x] ?? 0) + 1), a), {})).sort((a, b) => b[1] - a[1])
  const bands = count(all.map((e) => hourBand(new Date(e.at).getHours())))
  const states = count(all.flatMap((e) => e.states))
  const surfed = all.filter((e) => e.after !== undefined)
  const drop = surfed.length ? surfed.reduce((a, e) => a + (e.intensity - (e.after ?? e.intensity)), 0) / surfed.length : null
  // where control is better: share of "passed" per state, with at least 3 entries
  const byState = STATES.map((st) => {
    const xs = all.filter((e) => e.states.includes(st) && e.outcome !== 'open')
    return { st, n: xs.length, passed: xs.filter((e) => e.outcome === 'passed').length }
  }).filter((x) => x.n >= 3)
  return {
    total: all.length,
    week: { total: week.length, passed: week.filter((e) => e.outcome === 'passed').length, acted: week.filter((e) => e.outcome === 'acted').length },
    topBand: all.length >= 4 ? bands[0] : undefined,
    topStates: all.length >= 4 ? states.slice(0, 3) : [],
    avgDrop: surfed.length >= 3 ? drop : null,
    byState,
  }
}

/** Day number of the program (1 on the start day). */
export function resetDay(r: ResetPlan, today = dayKey()) {
  const [a, b] = [r.start, today].map((k) => {
    const [y, m, d] = k.split('-').map(Number)
    return Date.UTC(y, m - 1, d)
  })
  return Math.floor((b - a) / 86400000) + 1
}

/**
 * Honest numbers from the days the user marked. A day is clean when every target was marked clean.
 * A slip never erases the clean days already earned: they are counted as a total, beside the current run.
 */
export function resetStats(r: ResetPlan, today = dayKey()) {
  const n = Math.max(1, Math.min(30, resetDay(r, today)))
  const keys = Array.from({ length: 30 }, (_, i) => dayKey(addDays(fromKey(r.start), i)))
  const state = (k: string): 'clean' | 'slip' | 'open' => {
    const d = r.days[k]
    if (!d || !r.targets.every((t) => d[t])) return d && r.targets.some((t) => d[t] === 'slip') ? 'slip' : 'open'
    return r.targets.every((t) => d[t] === 'clean') ? 'clean' : 'slip'
  }
  const grid = keys.map((k, i) => ({ k, n: i + 1, s: state(k), future: k > today }))
  const past = grid.filter((g) => !g.future)
  const clean = past.filter((g) => g.s === 'clean').length
  const slips = past.filter((g) => g.s === 'slip').length
  // current run: clean days back from today (today may still be open)
  let run = 0
  for (let i = past.length - 1; i >= 0; i--) {
    if (past[i].s === 'clean') run++
    else if (i === past.length - 1 && past[i].s === 'open') continue
    else break
  }
  let best = 0
  let cur = 0
  for (const g of past) (cur = g.s === 'clean' ? cur + 1 : 0), (best = Math.max(best, cur))
  const yesterday = past.length >= 2 ? past[past.length - 2].s : 'open'
  return { day: n, done: resetDay(r, today) > 30, grid, clean, slips, run, best, todayState: state(today), afterSlip: yesterday === 'slip' }
}

const fromKey = (k: string) => {
  const [y, m, d] = k.split('-').map(Number)
  return new Date(y, m - 1, d)
}
