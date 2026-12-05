import { describe, expect, it } from 'vitest'
import { wordOnScreen } from './karaoke'

describe('karaoke captions', () => {
  it('lights the same word when the counts match', () => {
    expect(wordOnScreen(0, 5, 5)).toBe(0)
    expect(wordOnScreen(4, 5, 5)).toBe(4)
  })
  it('lights nothing before the first word or without timings', () => {
    expect(wordOnScreen(-1, 5, 5)).toBe(-1)
    expect(wordOnScreen(2, 0, 5)).toBe(-1)
  })
  it('maps proportionally when the voice split words differently, and reaches the last word', () => {
    expect(wordOnScreen(9, 10, 8)).toBe(7)
    expect(wordOnScreen(0, 10, 8)).toBe(0)
  })
})
