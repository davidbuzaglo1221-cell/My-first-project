import { describe, expect, it } from 'vitest'
import { addDays, dayKey } from './dates'
import { integrity, mustToday, reviewStatus } from './discipline'
import { checkinReminders } from './checkins'
import { growthIndex } from './insights'
import { initialState, type AppState } from './store'
import { books } from '../content'

const NOW = new Date(2026, 11, 9, 9).getTime()
const d = (n: number) => dayKey(addDays(new Date(NOW), n))
const habit = (checks: string[]) => ({ id: 'h', text: 'אימון', createdAt: NOW - 10 * 86400000, checks })

describe('discipline system', () => {
  it('nothing done means no number, not a made-up one', () => {
    expect(integrity(initialState(), NOW).pct).toBeUndefined()
    expect(growthIndex(initialState(), 'discipline')).toBe(0)
  })
  it('your word counts kept commitments over 30 days', () => {
    const s: AppState = { ...initialState(), habits: [habit([d(-1), d(-2), d(-3)])] }
    const w = integrity(s, NOW)
    expect(w.kept).toBe(3)
    expect(w.total).toBe(10) // 10 past days active, today not counted until done
  })
  it('a habit missed yesterday becomes today\'s must and leads the afternoon check-in', () => {
    const s: AppState = { ...initialState(), push: { on: true, hours: [9] }, habits: [habit([d(-2)])] }
    expect(mustToday(s, NOW).map((h) => h.id)).toEqual(['h'])
    const aft = checkinReminders(s, NOW).find((x) => x.id === `aft-${d(0)}`)!
    expect(aft.text).toContain('לא מפספסים פעמיים')
    expect(mustToday({ ...s, habits: [habit([d(-1)])] }, NOW)).toEqual([])
  })
  it('reviews are capped at five a day', () => {
    const ids = books.flatMap((b) => b.lessons).slice(0, 9).map((l) => l.id)
    const cards = Object.fromEntries(ids.map((id) => [id, { box: 1, due: NOW - 1 }]))
    const readDone = Object.fromEntries(ids.map((id) => [id, NOW - 86400000]))
    expect(reviewStatus({ ...initialState(), cards, readDone }, NOW).left).toBe(5)
    expect(reviewStatus({ ...initialState(), cards, readDone, reviewed: { [d(0)]: 5 } }, NOW).left).toBe(0)
  })
  it('a chapter learned without a graded card still counts as due, like the review screen shows', () => {
    const id = books[0].lessons[0].id
    expect(reviewStatus({ ...initialState(), readDone: { [id]: NOW - 86400000 } }, NOW).due).toBe(1)
  })
  it('after a longer gap there is no list of musts: the rule is one miss, not a pile of guilt', () => {
    const s: AppState = { ...initialState(), habits: [habit([d(-6)])] }
    expect(mustToday(s, NOW)).toEqual([])
    const fresh = { id: 'n', text: 'קריאה', createdAt: new Date(d(-1) + 'T10:00').getTime(), checks: [] }
    expect(mustToday({ ...initialState(), habits: [fresh] }, NOW).map((h) => h.id)).toEqual(['n'])
  })
})
