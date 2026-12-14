import { describe, expect, it } from 'vitest'
import { addDays, dayKey } from './dates'
import { checkinReminders, dayStatus } from './checkins'
import { remindersOf } from './mastery'
import { initialState, type AppState } from './store'

const NOW = new Date(2026, 11, 5, 9).getTime() // 09:00
const today = dayKey(new Date(NOW))
const base = (): AppState => ({ ...initialState(), push: { on: true, hours: [9, 21] } })
const task = (text: string, done?: number) => ({ id: text, text, day: today, important: false, urgent: false, kind: 'task' as const, at: NOW, done })

describe('daily check-ins', () => {
  it('nothing done yet: midday says so, afternoon names the first open thing', () => {
    const r = checkinReminders(base(), NOW)
    const mid = r.find((x) => x.id === `mid-${today}`)!
    expect(new Date(mid.at).getHours()).toBe(13)
    expect(mid.title).toContain('עוד לא התחיל')
    expect(mid.text).toContain('מדיטציה')
    const aft = r.find((x) => x.id === `aft-${today}`)!
    expect(new Date(aft.at).getHours()).toBe(17)
    expect(aft.text).toContain('מדיטציה')
  })
  it('reports what was done and what is still open, from the real data', () => {
    const s: AppState = { ...base(), mastery: { days: { [today]: { meditated: NOW } }, tasks: [task('להתקשר לאמא'), task('אימון', NOW)] } }
    const st = dayStatus(s, NOW)
    expect(st.done).toEqual(['מדיטציה', 'אימון'])
    expect(st.left.map((x) => x.label)).toEqual(['3 פרקים של היום', 'להתקשר לאמא', 'צעד מחוץ לאזור הנוחות'])
    const mid = checkinReminders(s, NOW).find((x) => x.id === `mid-${today}`)!
    expect(mid.text.startsWith('בוצע: מדיטציה, אימון. עוד לא: 3 פרקים של היום, להתקשר לאמא, צעד מחוץ לאזור הנוחות.')).toBe(true)
  })
  it('when everything is done there is no afternoon nag, only a good word at midday', () => {
    const s: AppState = { ...base(), mastery: { days: { [today]: { meditated: NOW } } }, readDone: { a: NOW, b: NOW, c: NOW }, edgeLog: { [today]: ['cold-end'] } }
    expect(dayStatus(s, NOW).done).toContain('צעד מחוץ לאזור הנוחות')
    const r = checkinReminders(s, NOW)
    expect(r.find((x) => x.id === `aft-${today}`)).toBeUndefined()
    expect(r.find((x) => x.id === `mid-${today}`)!.title).toContain('הכל בוצע')
  })
  it('no check-ins for a time already past, and a fallback for the next two days', () => {
    const late = new Date(2026, 11, 5, 18).getTime()
    const r = checkinReminders(base(), late)
    // only the evening call is still ahead today, since no chapter was heard
    expect(r.map((x) => x.id)).toEqual([`eve-${today}`, `mid-${dayKey(addDays(new Date(late), 1))}`, `mid-${dayKey(addDays(new Date(late), 2))}`])
  })
  it('2 of 3 chapters: the afternoon and the evening say the day is not finished, with what is left', () => {
    const two = { a: { pos: 1, dur: 1, done: true, doneAt: NOW - 3600e3, last: NOW }, b: { pos: 1, dur: 1, done: true, doneAt: NOW - 600e3, last: NOW } }
    const s: AppState = { ...base(), mastery: { days: { [today]: { meditated: NOW } } }, progress: two }
    expect(dayStatus(s, NOW).chapters).toEqual({ n: 2, goal: 3 })
    const r = checkinReminders(s, NOW)
    const aft = r.find((x) => x.id === `aft-${today}`)!
    expect(aft.title).toBe('עוד לא סיימת את היום')
    expect(aft.text).toContain('שמעת 2 מתוך 3 פרקים. נשאר פרק אחד')
    const eve = r.find((x) => x.id === `eve-${today}`)!
    expect(new Date(eve.at).getHours()).toBe(20)
    expect(eve.title).toBe('עוד לא סיימת את היום')
    expect(eve.url).toBe('#/library')
  })
  it('the goal met: no evening call; a chapter finished on another day does not count', () => {
    const old = { pos: 1, dur: 1, done: true, doneAt: NOW - 3 * 86400e3, last: NOW }
    const s: AppState = { ...base(), progress: { old }, readDone: { a: NOW, b: NOW } }
    expect(dayStatus(s, NOW).chapters.n).toBe(2)
    const met: AppState = { ...base(), chapterGoal: 2, readDone: { a: NOW, b: NOW } }
    expect(checkinReminders(met, NOW).some((x) => x.id === `eve-${today}`)).toBe(false)
  })
  it('can be turned off, and goes out with the rest of the reminders', () => {
    expect(checkinReminders({ ...base(), push: { on: true, hours: [9, 21], checks: false } }, NOW)).toEqual([])
    expect(remindersOf(base(), NOW).some((x) => x.id === `mid-${today}`)).toBe(true)
  })
  it('speaks to the listener in the masculine, without questions', () => {
    const all = checkinReminders({ ...base(), mastery: { tasks: [task('לסיים מצגת')], texts: { morning: 'טקסט' } }, habits: [{ id: 'h', text: 'שתייה', createdAt: NOW, checks: [] }] }, NOW)
    for (const x of all) expect(`${x.title} ${x.text}`).not.toMatch(/\?|את עשית|לך\b.*נקבה/)
  })
  it('the step outside the comfort zone is reminded while it is open, with the act itself', () => {
    const s: AppState = { ...base(), mastery: { days: { [today]: { meditated: NOW } } }, readDone: { a: NOW, b: NOW, c: NOW } }
    const aft = checkinReminders(s, NOW).find((x) => x.id === `aft-${today}`)!
    expect(aft.text).toContain('מחוץ לאזור הנוחות עוד מחכה')
    expect(aft.url).toBe('#/')
  })
})
