import { describe, expect, it } from 'vitest'
import { dayKey } from './dates'
import { edgeOfDay, edgeReps, edgeRing, RINGS, zoneScale } from './edge'

describe('edge of the comfort zone', () => {
  it('counts every act and never resets after missed days', () => {
    const s = { edgeLog: { '2026-01-01': ['cold-end'], '2026-03-09': ['ask-name', 'say-no'] } }
    expect(edgeReps(s)).toBe(3)
    expect(zoneScale(3)).toBeGreaterThan(zoneScale(0))
  })
  it('opens harder rings as the zone grows', () => {
    expect(edgeRing(0).index).toBe(0)
    expect(edgeRing(6).toNext).toBe(1)
    expect(edgeRing(7).index).toBe(1)
    expect(edgeRing(40).index).toBe(2)
  })
  it('gives a stable act for the day, from the right ring, skipping yesterday and changing on swap', () => {
    const d = new Date(2026, 11, 14, 10)
    const a = edgeOfDay({}, d)
    expect(RINGS[0].acts).toContain(a)
    expect(edgeOfDay({}, d)).toBe(a)
    const y = { edgeLog: { [dayKey(d.getTime() - 864e5)]: [a.id] } }
    expect(edgeOfDay(y, d).id).not.toBe(a.id)
    expect(edgeOfDay({ edgeSwap: { d: dayKey(d), n: 1 } }, d).id).not.toBe(a.id)
  })
})
