/** Which word on screen to light up, given the word the voice is saying (from its word timings).
 *  When the voice counted words differently from the text on screen (numbers, hyphens), its position is mapped proportionally. */
export function wordOnScreen(word: number, count: number, onScreen: number) {
  if (!count || word < 0 || !onScreen) return -1
  if (count === onScreen) return Math.min(word, onScreen - 1)
  return Math.min(onScreen - 1, Math.max(0, Math.floor(((word + 1) * onScreen) / count) - 1))
}
