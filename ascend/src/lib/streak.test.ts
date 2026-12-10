import { describe, expect, it } from 'vitest'
import { initialState, type AppState } from './store'
import { streakOf } from './streak'

const DAY = 86400000
const now = new Date('2026-12-20T15:00:00').getTime()
const day = (n: number) => {
  const d = new Date(now - n * DAY)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const withDays = (ns: number[]): AppState => ({ ...initialState(), checkins: Object.fromEntries(ns.map((n) => [day(n), { mood: 3, q: '', a: '', at: now - n * DAY }])) })

describe('streak', () => {
  it('counts consecutive active days up to yesterday while today is still open', () => {
    const st = streakOf(withDays([1, 2, 3]), now)
    expect(st.count).toBe(3)
    expect(st.todayDone).toBe(false)
  })
  it('today extends the run', () => {
    expect(streakOf(withDays([0, 1, 2]), now).count).toBe(3)
  })
  it('a missed day without a shield resets the run', () => {
    expect(streakOf(withDays([0, 1, 3, 4]), now).count).toBe(2)
  })
  it('seven days earn a shield that covers one missed day', () => {
    // days 10..4 active (7 days), day 3 missed, days 2..0 active
    const st = streakOf(withDays([10, 9, 8, 7, 6, 5, 4, 2, 1, 0]), now)
    expect(st.count).toBe(10)
    expect(st.shielded).toEqual([day(3)])
  })
  it('rewards open at milestones and stay earned', () => {
    const st = streakOf(withDays([0, 1, 2]), now)
    expect(st.earned.map((m) => m.days)).toEqual([3])
    expect(st.next?.days).toBe(7)
  })
  it('after two or more empty days it is a comeback, not a loss', () => {
    const st = streakOf(withDays([5, 6, 7]), now)
    expect(st.away).toBe(5)
    expect(st.comeback).toBe(true)
    expect(streakOf(withDays([1, 2, 3]), now).comeback).toBe(false)
    expect(streakOf(withDays([0, 5, 6, 7]), now).comeback).toBe(false)
  })
})
