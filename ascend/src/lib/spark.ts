/**
 * Sparks: three short doses of the library a day, one each morning, noon and evening.
 * Several short sessions spread through the day are remembered better than one long one (the spacing effect:
 * Cepeda et al., 2006; Kang, 2016), so the app gives a real reason to come back three times, and a new idea each
 * time. The heading comes first and the idea opens on a tap: a question you want answered holds attention
 * (the information gap, Loewenstein, 1994). Nothing is lost when a moment passes: a missed spark can still be
 * opened later the same day, and the count never touches the streak.
 */
import { IDEAS, dayNumber, type DailyIdea } from './daily'
import { dayKey } from './dates'
import type { AppState } from './store'

export type Moment = 'morning' | 'noon' | 'evening'
export const MOMENTS: { id: Moment; label: string; of: string; from: number }[] = [
  { id: 'morning', label: 'בוקר', of: 'הבוקר', from: 4 },
  { id: 'noon', label: 'צהריים', of: 'הצהריים', from: 11 },
  { id: 'evening', label: 'ערב', of: 'הערב', from: 17 },
]

/** The moment it is now: morning from 4, noon from 11, evening from 17 (and through the night). */
export const momentNow = (h = new Date().getHours()): Moment => (h >= 4 && h < 11 ? 'morning' : h >= 11 && h < 17 ? 'noon' : 'evening')

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a)
const N = IDEAS.length
// A stride co-prime with the pool, near the golden ratio of it, so consecutive sparks come from far-apart books.
const STRIDE = (() => {
  let k = Math.max(1, Math.round(N * 0.618))
  while (N > 1 && gcd(k, N) !== 1) k++
  return k
})()

/** The spark of a moment on a day: the same for everyone on that date, and never the same twice in a row. */
export function sparkFor(m: Moment, d: Date = new Date()): DailyIdea {
  const i = dayNumber(d) * 3 + MOMENTS.findIndex((x) => x.id === m)
  return IDEAS[(((i * STRIDE + 11) % N) + N) % N]
}

const NONE: Moment[] = []
/** Which moments of a day were opened (the same empty list each time, so a screen that reads it settles). */
export const sparksTaken = (s: Pick<AppState, 'sparks'>, d: Date = new Date()): Moment[] => s.sparks?.[dayKey(d)] ?? NONE

/** Whether a moment has already arrived today. */
export const momentOpen = (m: Moment, h = new Date().getHours()) => {
  const now = MOMENTS.findIndex((x) => x.id === momentNow(h))
  return MOMENTS.findIndex((x) => x.id === m) <= now
}
