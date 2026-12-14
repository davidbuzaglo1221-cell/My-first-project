/**
 * The edge: one small act outside the comfort zone each day. Unlike a streak it never resets.
 * Every act stays counted, the zone only grows, and the acts get harder as it grows (stretch, never panic).
 */
import { dayKey } from './dates'
import { store, type AppState } from './store'

export interface EdgeAct {
  id: string
  text: string
  /** Why it stretches you, in one line. */
  why: string
}

export const RINGS: { name: string; from: number; acts: EdgeAct[] }[] = [
  {
    name: 'הקצה הקרוב',
    from: 0,
    acts: [
      { id: 'cold-end', text: 'סיים את המקלחת בשלושים שניות של מים קרים.', why: 'הגוף לומד שאי נוחות עוברת.' },
      { id: 'ask-name', text: 'שאל לשמו של מישהו שאתה רואה כל יום ולא מכיר.', why: 'שיחה קטנה היא החזרה הכי זולה על אומץ.' },
      { id: 'phone-away', text: 'שעה אחת היום בלי טלפון בכלל, גם לא בכיס.', why: 'השעמום הוא בדיוק המקום שממנו בורחים.' },
      { id: 'new-route', text: 'לך היום בדרך שלא הלכת בה מעולם, או אכול משהו שלא טעמת.', why: 'המוח מתרגל לחדש בדברים הקטנים.' },
      { id: 'say-no', text: 'אמור "לא" לבקשה אחת היום, בלי להתנצל ובלי להסביר יותר מדי.', why: 'גבול הוא שריר.' },
      { id: 'first-hard', text: 'עשה את המשימה שאתה הכי דוחה לפני כל השאר, עשרים דקות.', why: 'הדחייה היא אזור הנוחות בתחפושת.' },
      { id: 'compliment', text: 'תן מחמאה כנה למישהו שזר לך.', why: 'הפחד ממבוכה קטן ככל שפוגשים אותו.' },
      { id: 'early', text: 'קום מחר חצי שעה לפני הרגיל, ותן אותה לדבר החשוב.', why: 'הבוקר הוא הניצחון הראשון של היום.' },
    ],
  },
  {
    name: 'הקצה האמיתי',
    from: 7,
    acts: [
      { id: 'ask-feedback', text: 'בקש ממישהו שאתה מעריך משוב כן על דבר אחד שאתה עושה, והקשב בלי להתגונן.', why: 'אמת לא נעימה היא הדרך הקצרה לצמוח.' },
      { id: 'speak-first', text: 'בשיחה או בפגישה הבאה, דבר ראשון.', why: 'מי שמדבר ראשון קובע את הכיוון.' },
      { id: 'record', text: 'הקלט את עצמך מדבר דקה על משהו שאתה יודע, והקשב להקלטה עד הסוף.', why: 'לראות את עצמך מבחוץ זה לא נוח, וזה עובד.' },
      { id: 'hard-workout', text: 'התאמן היום עד הנקודה שבה בא לך לעצור, ואז עוד חמש דקות.', why: 'הגבול הראשון הוא כמעט אף פעם לא הגבול האמיתי.' },
      { id: 'reach-out', text: 'שלח הודעה לאדם שאתה רוצה ללמוד ממנו, עם שאלה אחת ברורה.', why: 'הדלתות נפתחות רק למי שדופק.' },
      { id: 'hard-talk', text: 'פתח את השיחה שאתה דוחה כבר שבוע.', why: 'השיחה שאתה נמנע ממנה היא בדיוק זו שתשנה משהו.' },
      { id: 'learn-new', text: 'התחל ללמוד מיומנות שאתה גרוע בה, ותרגל עשרים דקות.', why: 'להיות מתחיל זה אזור הצמיחה.' },
      { id: 'alone-out', text: 'שב לבד בבית קפה או במסעדה, בלי טלפון, עשרים דקות.', why: 'מי שנוח לו עם עצמו פחות צריך את אזור הנוחות.' },
    ],
  },
  {
    name: 'הקצה העמוק',
    from: 21,
    acts: [
      { id: 'public', text: 'שתף ברבים משהו שיצרת או למדת, בשמך.', why: 'החשיפה היא המחיר של משהו שלך בעולם.' },
      { id: 'ask-big', text: 'בקש היום משהו שנראה לך גדול מדי: הנחה, הזדמנות, פגישה.', why: 'הגרוע ביותר שיקרה הוא "לא".' },
      { id: 'fast', text: 'דלג על ארוחה אחת היום, ושים לב שהרעב בא והולך.', why: 'דחפים חולפים כשלא מגיבים להם.' },
      { id: 'teach', text: 'למד מישהו אחר את מה שלמדת השבוע, בעשר דקות.', why: 'ללמד זה ללמוד פעמיים, ולעמוד מול אנשים.' },
      { id: 'commit', text: 'אמור למישהו מטרה אחת שלך עם תאריך, כדי שיוכל לשאול אותך.', why: 'מחויבות גלויה סוגרת את דלת היציאה.' },
      { id: 'quit-one', text: 'הפסק היום דבר אחד שאתה יודע שמושך אותך אחורה, לשבוע שלם.', why: 'לפעמים הצעד קדימה הוא לעזוב משהו.' },
      { id: 'mistake', text: 'הודה בטעות שלך בפני מי שנפגע ממנה, בלי "אבל".', why: 'אחריות מלאה היא הכוח הכי גדול שיש לך.' },
      { id: 'cold-full', text: 'מקלחת קרה מלאה, שלוש דקות, בנשימה איטית.', why: 'שליטה בנשימה בזמן לחץ עוברת לכל תחום.' },
    ],
  },
]

const ALL = RINGS.flatMap((r) => r.acts)
export const actById = Object.fromEntries(ALL.map((a) => [a.id, a]))

export const edgeLog = (s: Pick<AppState, 'edgeLog'>) => s.edgeLog ?? {}
export const edgeReps = (s: Pick<AppState, 'edgeLog'>) => Object.values(edgeLog(s)).reduce((n, ids) => n + ids.length, 0)

/** Which ring you are on, and how many more acts open the next one. */
export function edgeRing(reps: number) {
  let i = 0
  RINGS.forEach((r, k) => reps >= r.from && (i = k))
  const next = RINGS[i + 1]
  return { index: i, ring: RINGS[i], toNext: next ? next.from - reps : 0, nextName: next?.name }
}

/** The zone grows with every act and never shrinks: 1 at the start, gently larger as acts pile up. */
export const zoneScale = (reps: number) => 1 + Math.sqrt(reps) * 0.12

/** Today's act: from your ring, the same all day, skipping acts done in the last two weeks when possible. */
export function edgeOfDay(s: Pick<AppState, 'edgeLog' | 'edgeSwap'>, d: Date = new Date()) {
  const today = dayKey(d)
  const reps = edgeReps(s)
  const { ring } = edgeRing(reps)
  const recent = new Set<string>()
  for (let k = 1; k <= 14; k++) (edgeLog(s)[dayKey(d.getTime() - k * 864e5)] ?? []).forEach((id) => recent.add(id))
  const pool = ring.acts.filter((a) => !recent.has(a.id))
  const list = pool.length ? pool : ring.acts
  const swaps = s.edgeSwap?.d === today ? s.edgeSwap.n : 0
  const dayN = Math.floor(new Date(today).getTime() / 864e5)
  return list[(dayN * 5 + swaps) % list.length]
}

export const edgeDoneToday = (s: Pick<AppState, 'edgeLog'>, d: Date = new Date()) => (edgeLog(s)[dayKey(d)] ?? []).length > 0

export function doEdge(id: string) {
  const today = dayKey()
  store.set((s) => {
    const day = s.edgeLog?.[today] ?? []
    if (day.includes(id)) return {}
    return { edgeLog: { ...s.edgeLog, [today]: [...day, id] } }
  }, { immediate: true })
}

export function swapEdge() {
  const today = dayKey()
  store.set((s) => ({ edgeSwap: { d: today, n: (s.edgeSwap?.d === today ? s.edgeSwap.n : 0) + 1 } }))
}

/** Days with at least one act in the last 7, for a gentle "this week" line that never punishes a missed day. */
export const edgeWeek = (s: Pick<AppState, 'edgeLog'>, d: Date = new Date()) =>
  Array.from({ length: 7 }, (_, k) => (edgeLog(s)[dayKey(d.getTime() - k * 864e5)] ?? []).length > 0).filter(Boolean).length

export const stepsText = (n: number) => (n === 1 ? 'צעד אחד' : `${n} צעדים`)
