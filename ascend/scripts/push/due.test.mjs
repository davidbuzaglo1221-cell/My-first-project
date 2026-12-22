import { expect, it } from 'vitest'
import { dailyDue, isPushEndpoint, reminderDue } from './due.mjs'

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

it('only a real push service address is accepted', () => {
  for (const ok of ['https://web.push.apple.com/abc', 'https://fcm.googleapis.com/fcm/send/x', 'https://updates.push.services.mozilla.com/wpush/v2/x']) expect(isPushEndpoint(ok)).toBe(true)
  for (const no of ['https://127.0.0.1:1/x', 'https://127.0.0.1/x', 'https://localhost/x', 'https://[::1]/x', 'http://web.push.apple.com/x', '', undefined]) expect(isPushEndpoint(no)).toBe(false)
})
