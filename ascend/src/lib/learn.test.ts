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

describe('memory cards', () => {
  it('interleave books, so one sitting mixes ideas from different books', async () => {
    const { dueCards } = await import('./learn')
    const { initialState } = await import('./store')
    const a = books[0].lessons.slice(0, 3).map((l) => l.id)
    const b = books[1].lessons.slice(0, 3).map((l) => l.id)
    const readDone = Object.fromEntries([...a, ...b].map((id) => [id, 1]))
    const order = dueCards({ ...initialState(), readDone }).map((x) => x.b.id)
    expect(order.slice(0, 2)).toEqual([books[0].id, books[1].id])
    expect(order).toHaveLength(6)
  })
  it('easy moves a card up, hard keeps its box and comes back sooner, forgot starts tomorrow', async () => {
    const { gradeCard, store, initialState } = await import('./store')
    store.replace(initialState())
    const id = books[0].lessons[0].id
    store.set({ cards: { [id]: { box: 3, due: 0 } } })
    gradeCard(id, 'easy')
    expect(store.get().cards![id].box).toBe(4)
    gradeCard(id, 'hard')
    const hard = store.get().cards![id]
    expect(hard.box).toBe(4)
    expect(Math.round((hard.due - Date.now()) / 86400000)).toBe(8)
    gradeCard(id, 'forgot', true)
    expect(store.get().cards![id].box).toBe(1)
    expect(Object.values(store.get().reviewed ?? {})[0]).toBe(1)
  })
})
