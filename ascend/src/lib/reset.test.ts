import { describe, expect, it } from 'vitest'
import { RESET_DAYS } from '../content/reset'
import { resetDay, resetStats, type ResetPlan } from './urge'

const plan = (days: ResetPlan['days'], targets = ['א', 'ב']): ResetPlan => ({ start: '2026-12-01', targets, why: ['1', '2', '3'], days, steps: [] })

describe('30 יום חופשי', () => {
  it('has exactly 30 steps, each with a title, a reason and an action', () => {
    expect(RESET_DAYS).toHaveLength(30)
    for (const d of RESET_DAYS) expect(d.t && d.why && d.do).toBeTruthy()
  })
  it('counts the day number from the start, across months', () => {
    expect(resetDay(plan({}), '2026-12-01')).toBe(1)
    expect(resetDay(plan({}), '2026-12-30')).toBe(30)
    expect(resetDay(plan({}), '2026-12-31')).toBe(31)
    expect(resetStats(plan({}), '2026-12-31').done).toBe(true)
  })
  it('a day is clean only when every target is clean; a slip never erases earned days', () => {
    const r = plan({
      '2026-12-01': { א: 'clean', ב: 'clean' },
      '2026-12-02': { א: 'clean', ב: 'clean' },
      '2026-12-03': { א: 'clean', ב: 'slip' },
      '2026-12-04': { א: 'clean', ב: 'clean' },
      '2026-12-05': { א: 'clean' }, // half marked: still open
    })
    const st = resetStats(r, '2026-12-05')
    expect(st.clean).toBe(3)
    expect(st.slips).toBe(1)
    expect(st.best).toBe(2)
    expect(st.run).toBe(1) // today is open, so the run counts from yesterday back
    expect(st.todayState).toBe('open')
    expect(st.grid[5].future).toBe(true)
  })
  it('says "never miss twice" the day after a slip', () => {
    const r = plan({ '2026-12-01': { א: 'slip', ב: 'clean' } })
    expect(resetStats(r, '2026-12-02').afterSlip).toBe(true)
    expect(resetStats(r, '2026-12-03').afterSlip).toBe(false)
  })
})
