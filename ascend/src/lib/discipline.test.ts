import { describe, expect, it } from 'vitest'
import { addDays, dayKey } from './dates'
import { integrity, mustToday, reviewStatus } from './discipline'
import { checkinReminders } from './checkins'
import { growthIndex } from './insights'
import { initialState, type AppState } from './store'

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
    const cards = Object.fromEntries(Array.from({ length: 9 }, (_, i) => [`x-${i}`, { box: 1, due: NOW - 1 }]))
    expect(reviewStatus({ ...initialState(), cards }, NOW).left).toBe(5)
    expect(reviewStatus({ ...initialState(), cards, reviewed: { [d(0)]: 5 } }, NOW).left).toBe(0)
  })
})
