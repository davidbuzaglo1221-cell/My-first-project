import { describe, expect, it } from 'vitest'
import { IDEAS } from './daily'
import { dayKey } from './dates'
import { checkinReminders, sparkLine } from './checkins'
import { MOMENTS, momentNow, momentOpen, sparkFor, sparksTaken } from './spark'
import { initialState, type AppState } from './store'

const day = new Date(2026, 11, 11, 9)

describe('three sparks a day', () => {
  it('the moment follows the hour', () => {
    expect(momentNow(3)).toBe('evening')
    expect(momentNow(4)).toBe('morning')
    expect(momentNow(10)).toBe('morning')
    expect(momentNow(11)).toBe('noon')
    expect(momentNow(16)).toBe('noon')
    expect(momentNow(17)).toBe('evening')
    expect(momentNow(23)).toBe('evening')
  })
  it('a moment opens when it arrives, and stays open for the rest of the day', () => {
    expect(momentOpen('morning', 9)).toBe(true)
    expect(momentOpen('noon', 9)).toBe(false)
    expect(momentOpen('evening', 9)).toBe(false)
    expect(momentOpen('morning', 20)).toBe(true)
    expect(momentOpen('noon', 20)).toBe(true)
  })
  it('three different ideas each day, from different books, and a new set tomorrow', () => {
    const today = MOMENTS.map((m) => sparkFor(m.id, day))
    expect(new Set(today.map((x) => x.h)).size).toBe(3)
    expect(new Set(today.map((x) => x.bookTitle)).size).toBeGreaterThan(1)
    const tomorrow = MOMENTS.map((m) => sparkFor(m.id, new Date(2026, 11, 12, 9)))
    expect(tomorrow.some((x) => today.some((y) => y.h === x.h))).toBe(false)
  })
  it('every idea in the pool comes up over enough days', () => {
    const seen = new Set<string>()
    for (let i = 0; i < IDEAS.length; i++) for (const m of MOMENTS) seen.add(sparkFor(m.id, new Date(2026, 0, 1 + i)).h)
    expect(seen.size).toBe(new Set(IDEAS.map((x) => x.h)).size)
  })
  it('reads only the sparks of that day', () => {
    const s: Pick<AppState, 'sparks'> = { sparks: { [dayKey(day)]: ['morning'], '2026-12-10': ['noon', 'evening'] } }
    expect(sparksTaken(s, day)).toEqual(['morning'])
    expect(sparksTaken({}, day)).toEqual([])
  })
})

describe('spark lines in the check-ins', () => {
  const base = (): AppState => ({ ...initialState(), push: { on: true, hours: [9, 21] } })
  it('names the noon spark at 13:00 while it is closed, and stays quiet once opened', () => {
    const now = day.getTime()
    const mid = checkinReminders(base(), now).find((x) => x.id === `mid-${dayKey(day)}`)!
    expect(mid.text).toContain(sparkFor('noon', day).h)
    const opened: AppState = { ...base(), sparks: { [dayKey(day)]: ['noon'] } }
    expect(sparkLine(opened, 'noon', day)).toBe('')
  })
  it('the evening spark never makes an afternoon reminder on its own', () => {
    const s: AppState = { ...base(), mastery: { days: { [dayKey(day)]: { meditated: day.getTime() } } }, readDone: { x: day.getTime(), y: day.getTime(), z: day.getTime() } as AppState['readDone'], edgeLog: { [dayKey(day)]: ['cold-end'] } }
    expect(checkinReminders(s, day.getTime()).find((x) => x.id === `aft-${dayKey(day)}`)).toBeUndefined()
  })
})
