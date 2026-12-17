import type { Book, CategoryId, LearningPath, Lesson } from './types'
import { categories as allCategories, categoryById } from './categories'
import { moneyBooks } from './books/money'
import { persuasionBooks } from './books/persuasion'
import { psychologyBooks } from './books/psychology'
import { communicationBooks } from './books/communication'
import { confidenceBooks } from './books/confidence'
import { disciplineBooks } from './books/discipline'
import { businessBooks } from './books/business'
import { leadershipBooks } from './books/leadership'
import { mindsetBooks } from './books/mindset'
import { classicBooks } from './books/classics'
import { moreBooks } from './books/more'
import { essentialBooks } from './books/essentials'
import { library2Books } from './books/library2'
import { completeBooks } from './full'
import { parseBook } from './fullbook'
import { practice } from './practice'
import { deeper } from './deeper'
import { chapterIdeas } from './ideas'

const order = allCategories.map((c) => c.id)
export type * from './types'

const raw: Book[] = [
  ...moneyBooks,
  ...persuasionBooks,
  ...psychologyBooks,
  ...communicationBooks,
  ...confidenceBooks,
  ...disciplineBooks,
  ...businessBooks,
  ...leadershipBooks,
  ...mindsetBooks,
  ...classicBooks,
  ...moreBooks,
  ...essentialBooks,
  ...library2Books,
]

/** Only the best: books that repeat another book's core idea were removed so every title earns its place. */
const REMOVED = new Set(['difficult-conversations', 'getting-to-yes', 'power-of-habit', 'eat-that-frog', 'predictably-irrational', 'magic-of-thinking-big', 'obstacle-is-the-way', 'leaders-eat-last', 'millionaire-next-door', 'simple-path-to-wealth'])

/** Every book with a complete text gets one lesson per chapter: the whole book, only what matters. */
export const allBooks: Book[] = raw
  // a relationships book, not a dating manual: it lives with communication
  .map((b) => (b.id === 'attached' ? { ...b, category: 'communication' as CategoryId } : b))
  .filter((b) => !REMOVED.has(b.id))
  .map((b) => (completeBooks[b.id] ? { ...b, lessons: parseBook(b.id, completeBooks[b.id]), complete: true } : b))
  .map((b) => ({ ...b, lessons: b.lessons.map((l) => ({ ...l, script: deeper[l.id] ? `${l.script}\n${deeper[l.id]}` : l.script, steps: practice[l.id] ?? l.steps, ideas: chapterIdeas[l.id] })) }))
  .filter((b) => b.lessons.length > 0)
  .sort((a, b) => order.indexOf(a.category) - order.indexOf(b.category))

/**
 * The main shelf: books that build the person (discipline, habits, mind, character, relationships, money sense).
 * The rest stay readable on a separate shelf ("מדף נוסף"), with their progress, but out of the daily path:
 * manipulation tactics, startup and investing manuals, team management.
 */
export const EXTRA_SHELF = new Set(['art-of-war', 'intelligent-investor', 'think-and-grow-rich', 'lean-startup', 'zero-to-one', 'e-myth-revisited', 'good-to-great', 'hard-thing-about-hard-things', 'four-hour-workweek', 'blue-ocean-strategy', 'five-dysfunctions', '21-laws-of-leadership', 'awaken-the-giant'])
export const books: Book[] = allBooks.filter((b) => !EXTRA_SHELF.has(b.id))
export const extraBooks: Book[] = allBooks.filter((b) => EXTRA_SHELF.has(b.id))
/** Only areas that still have books on the main shelf. */
export const categories = allCategories.filter((c) => books.some((b) => b.category === c.id))
export { categoryById }

export const bookById: Record<string, Book> = Object.fromEntries(allBooks.map((b) => [b.id, b]))

export interface LessonRef {
  lesson: Lesson
  book: Book
  index: number
}

export const lessonIndex: Record<string, LessonRef> = {}
for (const book of allBooks) book.lessons.forEach((lesson, index) => (lessonIndex[lesson.id] = { lesson, book, index }))

export const allLessons: LessonRef[] = books.flatMap((book) => book.lessons.map((lesson, index) => ({ lesson, book, index })))

/** The main-shelf books of an area; an area that lives only on the extra shelf shows those. */
export const booksByCategory = (id: CategoryId) => {
  const main = books.filter((b) => b.category === id)
  return main.length ? main : extraBooks.filter((b) => b.category === id)
}

/** Hebrew narration pace, characters per second at 1× (calibrated at runtime). */
export const BASE_CPS = 12.5

export const scriptChars = (l: Lesson) => l.script.replace(/\s+/g, ' ').length
import audioManifest from './audioManifest.json'
const byVoice = audioManifest as Record<string, Record<string, { d: number }>>
const recorded = { ...byVoice.hila, ...byVoice.kore }
/** Real narration length when recorded, otherwise an estimate from the text. */
export const estimateSeconds = (l: Lesson, cps = BASE_CPS) => Math.round(recorded[l.id]?.d ?? scriptChars(l) / cps + 1.5)
export const bookSeconds = (b: Book) => b.lessons.reduce((s, l) => s + estimateSeconds(l), 0)

const ids = (...pairs: [string, number[]][]) => pairs.flatMap(([book, ns]) => ns.map((n) => `${book}-${n}`))

export const curatedPaths: LearningPath[] = [
  {
    id: 'path-edge',
    title: 'מחוץ לאזור הנוחות',
    subtitle: 'פחד, זהות ותרגול שמותח אותך',
    description: 'מסלול למי שקשה לו לזוז: מבינים שהפחד לא נעלם, בונים זהות של מי שעושה דברים קשים, ומתרגלים בדיוק בנקודה שבה זה מתחיל להיות לא נוח.',
    lessonIds: ids(['feel-the-fear', [1, 2]], ['mindset', [1]], ['atomic-habits', [2]], ['peak', [1]], ['daring-greatly', [1]], ['courage-to-be-disliked', [4]], ['cant-hurt-me', [2, 5]], ['grit', [2]], ['mindset', [5]], ['cant-hurt-me', [6]]),
    hue: 38,
    motif: 'stairs',
  },
  {
    id: 'path-wealth',
    title: 'יסודות העושר',
    subtitle: 'מהתנהגות כלכלית להשקעה נבונה',
    description: 'מסלול שמתחיל באיך אתה חושב על כסף, עובר דרך חיסכון והרגלים, ומסתיים בעקרונות השקעה שמגינים עליך מעצמך.',
    lessonIds: ids(['psychology-of-money', [1, 4, 7]], ['richest-man-in-babylon', [2]], ['rich-dad-poor-dad', [2]], ['psychology-of-money', [5]], ['richest-man-in-babylon', [5]]),
    hue: 152,
    motif: 'rings',
  },
  {
    id: 'path-persuasion',
    title: 'לשכנע בלי ללחוץ',
    subtitle: 'השפעה, משא ומתן ואמון',
    description: 'הפסיכולוגיה של ה״כן״, הטכניקות של משא ומתן בבני ערובה, והדרך להגיע להסכמות בלי להרוס יחסים.',
    lessonIds: ids(['influence', [2, 3, 4]], ['never-split-the-difference', [2, 3, 8]], ['how-to-win-friends', [4]], ['crucial-conversations', [2]], ['nonviolent-communication', [2]]),
    hue: 164,
    motif: 'arc',
  },
  {
    id: 'path-confidence',
    title: 'ביטחון שקט',
    subtitle: 'נוכחות, הערכה עצמית וחופש',
    description: 'לבנות ביטחון מבפנים: לקיים הבטחות לעצמך, להרגיע את הגוף, ולהפסיק לחיות לפי מה שאחרים חושבים.',
    lessonIds: ids(['six-pillars-self-esteem', [1, 5]], ['charisma-myth', [1, 2]], ['feel-the-fear', [1, 2]], ['courage-to-be-disliked', [3, 4]], ['daring-greatly', [1]], ['daring-greatly', [4]]),
    hue: 146,
    motif: 'sun',
  },
  {
    id: 'path-discipline',
    title: 'מערכת למשמעת',
    subtitle: 'הרגלים, ריכוז ובחירה',
    description: 'במקום כוח רצון, מערכת: הרגלים קטנים, בלוקים של ריכוז עמוק, והאומץ לומר לא לכל מה שלא חשוב.',
    lessonIds: ids(['atomic-habits', [1, 2, 5, 6]], ['getting-things-done', [3]], ['essentialism', [3, 4]], ['deep-work', [3]], ['cant-hurt-me', [5]]),
    hue: 160,
    motif: 'stairs',
  },
  {
    id: 'path-leader',
    title: 'להוביל אנשים',
    subtitle: 'אחריות, כוונה ותקשורת',
    description: 'מנהיגות שמתחילה באחריות מלאה, עוברת דרך חזון ברור, ומתבטאת בשיחות הקשות ביותר.',
    lessonIds: ids(['extreme-ownership', [1, 2]], ['seven-habits', [2, 4]], ['start-with-why', [1]], ['seven-habits', [5]], ['crucial-conversations', [3]], ['emotional-intelligence', [4]]),
    hue: 150,
    motif: 'pillar',
  },
  {
    id: 'path-calm',
    title: 'שקט פנימי',
    subtitle: 'סטואה, משמעות ורגש',
    description: 'כלים עתיקים וחדשים לשליטה ברגש, לחיים עם משמעות, ולשקט שלא תלוי בנסיבות.',
    lessonIds: ids(['meditations', [3, 4, 6]], ['mans-search-for-meaning', [2, 5]], ['power-of-now', [1, 4]], ['grit', [2]], ['emotional-intelligence', [3]]),
    hue: 168,
    motif: 'orbit',
  },
  {
    id: 'path-builder',
    title: 'חיים של מצוינות',
    subtitle: 'נחישות, ריכוז עמוק ומשמעות',
    description: 'השלב שבו הכל מתחבר: התמדה לאורך שנים, מצב של זרימה בעבודה, ואחריות מלאה על החיים שאתה בונה.',
    lessonIds: ids(['grit', [3, 4]], ['flow', [2, 4]], ['cant-hurt-me', [3]], ['seven-habits', [6]], ['mans-search-for-meaning', [4]]),
    hue: 176,
    motif: 'grid',
  },
]

export const pathById: Record<string, LearningPath> = Object.fromEntries(curatedPaths.map((p) => [p.id, p]))

/** How many key ideas a book teaches (the in-depth sections of all its chapters). */
export function bookIdeas(b: Book) {
  return b.lessons.reduce((a, l) => a + (l.ideas?.length ?? 0), 0)
}

/** Listening time as a short Hebrew label: minutes under an hour, then hours. */
export function formatHours(seconds: number) {
  const h = seconds / 3600
  return h < 1 ? formatMinutes(seconds) : `${Math.round(h)} שעות`
}

export function formatMinutes(seconds: number) {
  const m = Math.max(1, Math.round(seconds / 60))
  return m === 1 ? 'דקה' : `${m} דק׳`
}

export function formatClock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

/** What the narrator reads for a chapter: the text, then the bottom line, then how to apply it. */
export function spokenScript(l: Lesson) {
  const extra = [`השורה התחתונה: ${l.takeaway}`]
  if (l.steps?.length) extra.push(`ובפועל, ${l.steps.join(' ')}`)
  return [l.script, ...spokenIdeas(l), ...extra].join('\n')
}

/** The key ideas as narrated paragraphs: each heading, then its explanation. */
export function spokenIdeas(l: Lesson) {
  return (l.ideas ?? []).flatMap((i) => [`${i.h}.`, i.t])
}
