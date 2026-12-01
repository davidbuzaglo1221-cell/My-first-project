import { describe, expect, it } from 'vitest'
import { books } from '../content'
import { dayKey } from './dates'
import { initialState } from './store'
import { weekReview } from './weekly'

const D = 86400000
const today = new Date('2026-12-10T12:00:00')
const day = (n: number) => dayKey(today.getTime() - n * D)

describe('weekly review', () => {
  it('counts this week against the week before, only from real data', () => {
    const s = initialState()
    const [a, b2, c] = books[0].lessons
    s.progress = {
      [a.id]: { pos: 0, dur: 1, done: true, doneAt: today.getTime() - 1 * D, last: 0 },
      [b2.id]: { pos: 0, dur: 1, done: true, doneAt: today.getTime() - 2 * D, last: 0 },
      [c.id]: { pos: 0, dur: 1, done: true, doneAt: today.getTime() - 9 * D, last: 0 },
    }
    s.log = { [day(0)]: 600, [day(1)]: 300, [day(8)]: 120 }
    const w = weekReview(s, today)
    const row = (id: string) => w.rows.find((r) => r.id === id)!
    expect(row('chapters')).toMatchObject({ now: 2, before: 1 })
    expect(row('minutes')).toMatchObject({ now: 15, before: 2 })
    expect(row('days')).toMatchObject({ now: 2, before: 1 })
    expect(w.rows.find((r) => r.id === 'calm')).toBeUndefined()
  })

  it('marks a habit as stronger when it was done more than last week', () => {
    const s = initialState()
    s.habits = [
      { id: 'h1', text: 'הליכה', createdAt: 0, checks: [day(0), day(1), day(2), day(9)] },
      { id: 'h2', text: 'קריאה', createdAt: 0, checks: [day(8), day(9), day(10)] },
    ]
    const w = weekReview(s, today)
    expect(w.habits[0]).toMatchObject({ id: 'h1', now: 3, before: 1, days: 4, stronger: true })
    expect(w.habits[1]).toMatchObject({ id: 'h2', now: 0, stronger: false })
    expect(w.stronger).toBe(1)
  })

  it('is empty when nothing happened', () => {
    expect(weekReview(initialState(), today).empty).toBe(true)
  })
})
