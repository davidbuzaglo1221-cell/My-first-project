import { expect, it } from 'vitest'
import { dailyDue, messageText, reminderDue } from './due.mjs'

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
it('a long list that became a file is read from the file, and only from the relay', async () => {
  const get = async () => ({ text: async () => '{"rem":1}' })
  expect(await messageText({ message: 'x' }, get)).toBe('x')
  expect(await messageText({ message: 'You received a file', attachment: { url: 'https://ntfy.sh/file/a.txt', size: 5000 } }, get)).toBe('{"rem":1}')
  await expect(messageText({ attachment: { url: 'https://evil.test/a', size: 1 } }, get)).rejects.toThrow()
})
