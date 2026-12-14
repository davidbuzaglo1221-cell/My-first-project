/**
 * Check-ins during the day: the app looks at what you already did today and what is still open, and tells you.
 * Statements, not questions. Built on the device from your own data, then handed to the sender as reminders
 * (encrypted), so a notification at 13:00 says exactly what was done and what was not when you last used the app.
 * Every change in the app sends the list again, so a thing you finished stops being reminded.
 */
import { addDays, dayKey } from './dates'
import { chapterGoal, todayChecks } from './daily'
import type { Reminder } from './push'
import type { AppState } from './store'
import { mustToday, reviewStatus } from './discipline'
import { sparkFor, sparksTaken, type Moment } from './spark'
import { edgeDoneToday, edgeOfDay } from './edge'

export const MIDDAY = [13, 0] as const
export const AFTERNOON = [17, 30] as const
/** Last call: only when the day's chapters are not done yet. */
export const EVENING = [20, 30] as const

export interface DayStatus {
  /** Chapters finished today, and the daily goal. */
  chapters: { n: number; goal: number }
  done: string[]
  left: { kind: 'meditation' | 'chapter' | 'text' | 'task' | 'habit' | 'must' | 'review' | 'edge'; label: string; hint?: string }[]
}

/** What was done today and what is still open, from the user's own data only. */
export function dayStatus(s: AppState, now = Date.now()): DayStatus {
  const d = new Date(now)
  const day = dayKey(d)
  const m = s.mastery ?? {}
  const checks = todayChecks(s, d)
  const done: string[] = []
  const left: DayStatus['left'] = []
  const meditated = !!m.days?.[day]?.meditated || checks.practice
  ;(meditated ? done.push('מדיטציה') : left.push({ kind: 'meditation', label: 'מדיטציה' }))
  const { chapters: n, goal } = checks
  ;(n >= goal ? done.push(chapterCount(goal)) : left.push({ kind: 'chapter', label: n ? `עוד ${chapterCount(goal - n)}` : `${chapterCount(goal)} של היום` }))
  if (m.texts?.morning) (m.texts.read?.[day]?.m ? done.push('טקסט הבוקר') : left.push({ kind: 'text', label: 'טקסט הבוקר' }))
  for (const t of m.tasks ?? []) {
    if (t.day !== day || t.kind !== 'task') continue
    t.done ? done.push(t.text) : left.push({ kind: 'task', label: t.text })
  }
  const must = new Set(mustToday(s, now).map((h) => h.id))
  for (const h of s.habits ?? []) {
    if (h.archived) continue
    if (h.checks.includes(day)) done.push(h.text)
    else if (must.has(h.id)) left.unshift({ kind: 'must', label: h.text })
    else left.push({ kind: 'habit', label: h.text })
  }
  const r = reviewStatus(s, now)
  if (r.done > 0 && r.left === 0) done.push('חזרה על רעיונות')
  else if (r.left > 0) left.push({ kind: 'review', label: `לזכור ${r.left} רעיונות` })
  // The day's step outside the comfort zone: counted, never reset, and reminded while it is still open.
  if (edgeDoneToday(s, d)) done.push('צעד מחוץ לאזור הנוחות')
  else left.push({ kind: 'edge', label: 'צעד מחוץ לאזור הנוחות', hint: edgeOfDay(s, d).text })
  return { chapters: { n, goal }, done, left }
}

/** "פרק אחד", "2 פרקים". */
export const chapterCount = (k: number) => (k === 1 ? 'פרק אחד' : `${k} פרקים`)

/** How the day's chapters stand, said plainly: "שמעת 2 מתוך 3 פרקים. נשאר פרק אחד". */
export function chapterLine({ n, goal }: DayStatus['chapters']): string {
  if (n >= goal) return `סגרת את ${chapterCount(goal)} של היום.`
  if (!n) return `עוד לא שמעת היום אף פרק. היעד: ${chapterCount(goal)}.`
  return `שמעת ${n} מתוך ${goal} פרקים. נשאר ${chapterCount(goal - n)}, ואז היום סגור.`
}

const list = (xs: string[], n = 3) => xs.slice(0, n).join(', ') + (xs.length > n ? ` ועוד ${xs.length - n}` : '')
const at = (day: string, [h, mi]: readonly [number, number]) => {
  const [y, mo, d] = day.split('-').map(Number)
  return new Date(y, mo - 1, d, h, mi).getTime()
}

/** The midday status line: what is done, what is not yet. */
export function middayText(st: DayStatus): { title: string; text: string } {
  if (!st.left.length) return { title: 'צהריים. הכל בוצע', text: `סגרת כבר: ${list(st.done)}. נשאר רק לשמור על הקצב.` }
  if (!st.done.length) return { title: 'צהריים. היום עוד לא התחיל', text: `עוד לא עשית כלום מהיום: ${list(st.left.map((x) => x.label))}. חמש דקות עכשיו, ואתה בתנועה.` }
  return { title: 'צהריים. בדיקת מצב', text: `בוצע: ${list(st.done, 2)}. עוד לא: ${list(st.left.map((x) => x.label))}.` }
}

/** The afternoon nudge: the one thing still open, said plainly, with a way to do it now. */
export function afternoonText(st: DayStatus, learnCue?: string): { title: string; text: string } | undefined {
  const x = st.left[0]
  if (!x) return undefined
  const more = st.left.length > 1 ? ` ויש עוד ${st.left.length - 1} פתוחים.` : ''
  const lines: Record<DayStatus['left'][number]['kind'], string> = {
    meditation: 'עוד לא עשית מדיטציה היום. חמש דקות עכשיו מחזירות את הראש למקום.',
    chapter: learnCue ? `קבעת לשמוע פרק ${learnCue}. ${chapterLine(st.chapters)}` : chapterLine(st.chapters),
    text: 'עוד לא קראת את טקסט הבוקר שלך. דקה אחת בקול, גם עכשיו זה נחשב.',
    task: `המשימה "${x.label}" עדיין פתוחה. זה הזמן לסגור אותה.`,
    habit: `עוד לא סימנת היום: ${x.label}.`,
    must: `${x.label}: פספסת אתמול. היום לא מפספסים פעמיים.`,
    review: `${x.label.replace('לזכור', 'יש')} שמחכים לחזרה. שתי דקות, והם נשארים איתך.`,
    edge: `הצעד של היום מחוץ לאזור הנוחות עוד מחכה: ${x.hint ?? ''} אחד קטן, וזה נספר לתמיד.`,
  }
  return { title: st.chapters.n > 0 && x.kind === 'chapter' ? 'עוד לא סיימת את היום' : 'נשארו כמה שעות ליום', text: lines[x.kind] + more }
}

/** The evening call, only while the day's chapters are not done: "you have not finished the day". */
export function eveningText(st: DayStatus): { title: string; text: string } | undefined {
  const { n, goal } = st.chapters
  if (n >= goal) return undefined
  return { title: 'עוד לא סיימת את היום', text: `${chapterLine(st.chapters)} עוד יש זמן לסגור את זה הערב.` }
}

/** One quiet line about the spark of that moment, only while it is still closed. */
export function sparkLine(s: AppState, m: Moment, d: Date): string {
  if (sparksTaken(s, d).includes(m)) return ''
  return ` ${m === 'noon' ? 'הניצוץ של הצהריים' : 'הניצוץ של הערב'} מחכה לך: "${sparkFor(m, d).h}".`
}

const routeOf = (k?: DayStatus['left'][number]['kind']) => (k === 'chapter' ? '#/library' : k === 'meditation' ? '#/morning' : k === 'review' ? '#/notes/cards' : k === 'must' ? '#/mastery/discipline' : k === 'edge' ? '#/' : '#/mastery/day')

/**
 * Today's two check-ins from the current state, and a midday check-in for the next two days in case the app is
 * not opened (it is replaced the moment it is, since every open sends the list again).
 */
export function checkinReminders(s: AppState, now = Date.now()): Reminder[] {
  if (s.push?.checks === false) return []
  const today = dayKey(new Date(now))
  const st = dayStatus(s, now)
  const out: Reminder[] = []
  const mid = at(today, MIDDAY)
  if (mid > now) {
    const t = middayText(st)
    out.push({ id: `mid-${today}`, at: mid, url: routeOf(st.left[0]?.kind), title: t.title, text: t.text + sparkLine(s, 'noon', new Date(mid)) })
  }
  const aft = at(today, AFTERNOON)
  const a = afternoonText(st, s.daily?.learnCue)
  if (a && aft > now) out.push({ id: `aft-${today}`, at: aft, url: routeOf(st.left[0]?.kind), title: a.title, text: a.text + sparkLine(s, 'evening', new Date(aft)) })
  const eve = at(today, EVENING)
  const e = eveningText(st)
  if (e && eve > now) out.push({ id: `eve-${today}`, at: eve, url: routeOf('chapter'), ...e })
  for (const n of [1, 2]) {
    const day = dayKey(addDays(new Date(now), n))
    const tasks = (s.mastery?.tasks ?? []).filter((t) => t.day === day && t.kind === 'task' && !t.done).length
    out.push({
      id: `mid-${day}`,
      at: at(day, MIDDAY),
      url: '#/mastery/day',
      title: 'צהריים. עוד לא פתחת היום',
      text: `מדיטציה ו־${chapterCount(chapterGoal(s))} של היום מחכים לך${tasks ? `, ויש לך ${tasks === 1 ? 'משימה אחת' : `${tasks} משימות`} להיום` : ''}. צעד אחד חדש מחוץ לאזור הנוחות, ושלושה ניצוצות, לבוקר, לצהריים ולערב.`,
    })
  }
  return out
}
