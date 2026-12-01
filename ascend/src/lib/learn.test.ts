import { describe, expect, it } from 'vitest'
import { books } from '../content'
import { HABIT_DAYS, habitStrength, recallQuestion } from './learn'

describe('habit strength', () => {
  it('counts days done, not days in a row, and caps at 66', () => {
    expect(habitStrength(['2026-12-01', '2026-12-03']).days).toBe(2)
    expect(habitStrength(['2026-12-01', '2026-12-01']).days).toBe(1)
    const many = Array.from({ length: 80 }, (_, i) => `d${i}`)
    expect(habitStrength(many)).toEqual({ days: HABIT_DAYS, ratio: 1, automatic: true })
  })
})

describe('recall question', () => {
  it('asks for the core idea with the right answer among the options', () => {
    const l = books[0].lessons[0]
    const q = recallQuestion(l.id)!
    expect(q.options[q.answer]).toBe(l.takeaway)
    expect(q.options.length).toBeGreaterThanOrEqual(3)
  })
})
