import { expect, it } from 'vitest'
import { frameHeight } from './frame'

const phone = { standalone: true, innerWidth: 393, innerHeight: 793, screenWidth: 393, screenHeight: 852 }
it('the frame reaches the end of the screen on a home-screen iPhone, and nowhere else', () => {
  expect(frameHeight(phone)).toBe(852)
  expect(frameHeight({ ...phone, innerHeight: 852 })).toBe(852)
  expect(frameHeight({ ...phone, standalone: false })).toBe(0)
  expect(frameHeight({ ...phone, innerWidth: 852, innerHeight: 393 })).toBe(0) // on its side
  expect(frameHeight({ ...phone, innerHeight: 500 })).toBe(0) // a small window, not a missing strip
})
