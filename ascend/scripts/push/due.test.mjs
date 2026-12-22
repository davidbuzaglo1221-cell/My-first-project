import { expect, it } from 'vitest'
import { dailyDue, reminderDue } from './due.mjs'

const min = 60000
it('a reminder is sent once, on time or up to 90 minutes late', () => {
  const at = 1e12
  expect(reminderDue(at, at - min)).toBe(false)
  expect(reminderDue(at, at)).toBe(true)
  expect(reminderDue(at, at + 80 * min)).toBe(true)
  expect(reminderDue(at, at + 91 * min)).toBe(false)
  expect(reminderDue(at, at, at)).toBe(false)
})
it('the daily message goes once inside its three hours', () => {
  expect(dailyDue(9, { hour: 8, day: 'a' })).toBe(false)
  expect(dailyDue(9, { hour: 11, day: 'a' }, 'b')).toBe(true)
  expect(dailyDue(9, { hour: 9, day: 'a' }, 'a')).toBe(false)
  expect(dailyDue(9, { hour: 12, day: 'a' })).toBe(false)
})
