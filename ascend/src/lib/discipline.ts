/**
 * The discipline system: keeping your word to yourself, measured from what you actually did.
 * - "Your word": of everything you committed to in the last 30 days (habits, today's tasks, discipline challenges),
 *   how much you kept. A real percentage, never an estimate.
 * - "Never miss twice": one missed day barely affects a habit (Lally et al. 2010); two in a row starts a new pattern.
 *   A habit missed yesterday becomes today's must, and the check-ins name it first.
 * - Spaced review: memory cards due today, capped at 5 a day (about two minutes), counted as real activity.
 */
import { addDays, dayKey } from './dates'
import type { AppState, Habit } from './store'
import { dueCards } from './learn'

export const REVIEW_QUOTA = 5

const activeOn = (h: Habit, day: string) => !h.archived && dayKey(h.createdAt) <= day

/**
 * Habits you missed once, yesterday, and haven't marked today: today they come first. After a longer gap the
 * rule has already been broken, and a list of "musts" only adds guilt, which makes people quit (the
 * "what-the-hell" effect); those habits wait quietly and the home screen welcomes you back instead.
 */
export function mustToday(s: AppState, now = Date.now()): Habit[] {
  const today = dayKey(new Date(now))
  const yday = dayKey(addDays(new Date(now), -1))
  const before = dayKey(addDays(new Date(now), -2))
  return s.habits.filter(
    (h) =>
      activeOn(h, yday) &&
      !h.checks.includes(yday) &&
      !h.checks.includes(today) &&
      (h.checks.includes(before) || dayKey(h.createdAt) === yday),
  )
}

/** Your word to yourself over the last `days` days (today included only for what is already done). */
export function integrity(s: AppState, now = Date.now(), days = 30) {
  const today = dayKey(new Date(now))
  let kept = 0
  let total = 0
  for (let i = 0; i < days; i++) {
    const day = dayKey(addDays(new Date(now), -i))
    for (const h of s.habits) {
      if (!activeOn(h, day)) continue
      const ok = h.checks.includes(day)
      if (day === today && !ok) continue
      total++
      if (ok) kept++
    }
    for (const t of s.mastery?.tasks ?? []) {
      if (t.day !== day || t.kind !== 'task') continue
      if (day === today && !t.done) continue
      total++
      if (t.done) kept++
    }
  }
  for (const x of s.mastery?.ladder?.log ?? []) {
    if (x.at < now - days * 86400000) continue
    total++
    if (x.ok) kept++
  }
  return { kept, total, pct: total ? Math.round((kept / total) * 100) : undefined }
}

/** Memory cards that are due now, and how many were reviewed today. */
export function reviewStatus(s: AppState, now = Date.now()) {
  // The same cards the review screen shows: learned chapters whose time came, including ones never graded yet.
  const due = dueCards(s, now).length
  const done = s.reviewed?.[dayKey(new Date(now))] ?? 0
  return { due, done, left: done >= REVIEW_QUOTA ? 0 : Math.min(due, REVIEW_QUOTA - done) }
}
