import { useEffect, useState } from 'react'
import { lessonIndex } from '../content'
import { load } from '../engine/player'
import { recallQuestion } from '../lib/learn'
import { todayChecks } from '../lib/daily'
import { GoalBar } from '../ui/Daily'
import { chapterCount } from '../lib/checkins'
import { addHabit, gradeCard, markActionDone, saveJournal, setLearnCue, useStore } from '../lib/store'
import { IconCheck, IconPlay, IconPlus, IconShare } from '../ui/Icons'
import { drawQuoteCard, shareCard } from '../lib/shareCard'
import { Sheet } from '../ui/Kit'
import { openPlayer, showComplete, toast, useUI } from '../ui/uiState'

export function LessonComplete() {
  const { completeId } = useUI()
  const [lastId, setLastId] = useState<string>()
  useEffect(() => {
    if (completeId) setLastId(completeId)
  }, [completeId])
  const id = completeId ?? lastId
  const ref = id ? lessonIndex[id] : undefined
  const done = useStore((s) => (id ? s.progress[id]?.done : false))
  const actionDone = useStore((s) => (id ? !!s.actions[id] : false))
  const habitAdded = useStore((s) => !!ref?.lesson.exercise.habit && s.habits.some((h) => h.text === ref.lesson.exercise.habit && !h.archived))
  const existing = useStore((s) => (id && ref?.lesson.exercise.reflect ? s.journal.find((j) => j.lessonId === id)?.text ?? '' : ''))
  const today = todayChecks(useStore((s) => s))
  const [text, setText] = useState('')
  useEffect(() => setText(existing), [existing, id])
  const habitCue = useStore((s) => (ref?.lesson.exercise.habit ? s.habits.find((h) => h.text === ref.lesson.exercise.habit && !h.archived)?.cue : undefined))
  const [cue, setCue] = useState<string>()
  const [picked, setPicked] = useState<number>()
  useEffect(() => (setPicked(undefined), setCue(undefined)), [id])

  if (!ref) return null
  const { lesson, book, index } = ref
  const next = book.lessons[index + 1]
  const close = () => showComplete(undefined)

  return (
    <Sheet open={!!completeId} onClose={close} label="סיום שיעור" className="done-sheet">
      <div className="done">
        <div className={`done__seal ${done ? 'is-done' : ''}`} aria-hidden="true">
          <IconCheck size={30} />
        </div>
        <p className="done__kicker">{done ? 'הפרק הושלם' : `פרק ${index + 1} ב״${book.title}״`}</p>
        {done && (
          <div className="done__goal">
            <GoalBar n={today.chapters} goal={today.goal} />
            <span>{today.chapter ? `${today.chapters} מתוך ${today.goal}. סיימת את היום` : `${today.chapters} מתוך ${today.goal} פרקים היום. עוד ${chapterCount(today.goal - today.chapters)}`}</span>
          </div>
        )}
        <Recall lessonId={lesson.id} takeaway={lesson.takeaway} picked={picked} onPick={setPicked} />
        {(picked !== undefined || !recallQuestion(lesson.id)) && <QuoteShare key={lesson.id} quote={lesson.takeaway} book={book.title} author={book.author} />}

        <div className="done__task">
          <h3>התרגיל שלך</h3>
          <p>{lesson.exercise.task}</p>
          <button className={`btn ${actionDone ? 'btn--done' : 'btn--primary'}`} onClick={() => (markActionDone(lesson.id, !actionDone), !actionDone && toast('כל הכבוד. ככה ידע הופך להרגל.'))}>
            {actionDone ? (
              <>
                <IconCheck size={18} /> ביצעתי
              </>
            ) : (
              'סמן שביצעתי'
            )}
          </button>
        </div>

        {lesson.exercise.habit && (
          <div className="done__habit">
            <div>
              <h3>להפוך את זה להרגל</h3>
              <p>{lesson.exercise.habit}</p>
            </div>
            <p className="plan__why">בחר רגע קבוע ביום. מחקרים מראים שתוכנית של ״אחרי ש... אני...״ מגדילה משמעותית את הסיכוי לבצע.</p>
            <div className="plan__cues" role="radiogroup" aria-label="מתי תעשה את זה">
              {CUES.map((c) => {
                const on = (cue ?? habitCue) === c
                return (
                  <button key={c} role="radio" aria-checked={on} className={`chip ${on ? 'is-on' : ''}`} onClick={() => (setCue(c), habitAdded && addHabit(lesson.exercise.habit!, lesson.id, c))}>
                    {c}
                  </button>
                )
              })}
            </div>
            {(cue ?? habitCue) && (
              <p className="plan__line">
                <span>{cue ?? habitCue},</span> {lesson.exercise.habit}
              </p>
            )}
            <button
              className={`btn btn--wide ${habitAdded ? 'btn--done' : 'btn--ghost'}`}
              disabled={habitAdded}
              onClick={() => (addHabit(lesson.exercise.habit!, lesson.id, cue), toast(cue ? 'התוכנית נקבעה. נתראה ברגע שבחרת.' : 'ההרגל נוסף. תסמן אותו כל יום במסך צמיחה.'))}
            >
              {habitAdded ? (
                <>
                  <IconCheck size={16} /> במעקב
                </>
              ) : (
                <>
                  <IconPlus size={16} /> {cue ? 'קבע את התוכנית' : 'הוסף למעקב'}
                </>
              )}
            </button>
          </div>
        )}

        {lesson.exercise.reflect && (
          <div className="done__reflect">
            <label htmlFor="reflect">{lesson.exercise.reflect}</label>
            <textarea id="reflect" rows={3} value={text} onChange={(e) => setText(e.target.value)} placeholder="כמה מילים, רק בשבילך" />
            <button className="btn btn--ghost" disabled={!text.trim() || text.trim() === existing} onClick={() => (saveJournal(lesson.id, lesson.exercise.reflect!, text), toast('נשמר ביומן התובנות'))}>
              שמור ביומן
            </button>
          </div>
        )}

        {next && <LearnPlan />}

        <div className="done__next">
          {next ? (
            <button className="btn btn--wide btn--primary" onClick={() => (close(), load(next.id, { autoplay: true, from: 0 }), openPlayer())}>
              <IconPlay size={16} /> לפרק הבא: {next.title}
            </button>
          ) : (
            <p className="done__end">סיימת את כל הפרקים של ״{book.title}״.</p>
          )}
          <button className="btn btn--wide btn--quiet" onClick={close}>
            סגור
          </button>
        </div>
      </div>
    </Sheet>
  )
}

/**
 * A plan for the next chapter: one fixed moment of the day. Writing down when you will do something raises the
 * chance you do it (planning prompts: Milkman et al., 2011). Shown on the day screen and in the afternoon check-in.
 */
function LearnPlan() {
  const cue = useStore((s) => s.daily?.learnCue)
  return (
    <div className="done__plan">
      <h3>מתי הפרק הבא?</h3>
      <div className="plan__cues" role="radiogroup" aria-label="מתי תשמע את הפרק הבא">
        {CUES.map((c) => (
          <button key={c} role="radio" aria-checked={cue === c} className={`chip ${cue === c ? 'is-on' : ''}`} onClick={() => (setLearnCue(cue === c ? undefined : c), cue !== c && toast('נקבע. זה הרגע שלך ללמוד.'))}>
            {c}
          </button>
        ))}
      </div>
    </div>
  )
}

/** If-then anchors: moments that already happen every day. */
const CUES = ['אחרי הקפה של הבוקר', 'אחרי ארוחת הצהריים', 'כשאני חוזר הביתה', 'לפני השינה']

/** Retrieval first: try to recall the idea, then see it. Feeds the spaced memory cards. */
function Recall({ lessonId, takeaway, picked, onPick }: { lessonId: string; takeaway: string; picked?: number; onPick: (i: number) => void }) {
  const q = recallQuestion(lessonId)
  if (!q) return <blockquote className="done__quote">{takeaway}</blockquote>
  if (picked === undefined)
    return (
      <div className="recall">
        <p className="recall__ask">לפני שנזכיר — מה היה הרעיון המרכזי?</p>
        <div className="recall__opts">
          {q.options.map((o, i) => (
            <button key={i} className="recall__opt" onClick={() => (onPick(i), gradeCard(lessonId, i === q.answer))}>
              {o}
            </button>
          ))}
        </div>
        <button className="recall__skip" onClick={() => onPick(-1)}>
          הצג לי
        </button>
      </div>
    )
  const right = picked === q.answer
  return (
    <div className="recall is-open">
      {picked >= 0 && <p className={`recall__verdict ${right ? 'is-right' : ''}`}>{right ? 'נכון. הניסיון להיזכר הוא מה שמקבע.' : 'קרוב. עכשיו זה ייזכר טוב יותר.'}</p>}
      <blockquote className="done__quote">{takeaway}</blockquote>
    </div>
  )
}

/** The idea as a card to share: black, ivory and gold. Previewed first, so the share sheet opens on one tap. */
function QuoteShare({ quote, book, author }: { quote: string; book: string; author: string }) {
  const [file, setFile] = useState<File>()
  const [url, setUrl] = useState<string>()
  const [busy, setBusy] = useState(false)
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url])
  const make = async () => {
    setBusy(true)
    const blob = await drawQuoteCard(quote, book, author)
    setBusy(false)
    if (!blob) return toast('לא הצלחתי ליצור את הכרטיס')
    setFile(new File([blob], 'hamasa-quote.png', { type: 'image/png' }))
    setUrl(URL.createObjectURL(blob))
  }
  if (!url)
    return (
      <button className="qshare__open" onClick={make} disabled={busy}>
        <IconShare size={17} /> {busy ? 'מכין את הכרטיס' : 'כרטיס לשיתוף'}
      </button>
    )
  return (
    <div className="qshare">
      <img src={url} alt={`כרטיס עם המשפט: ${quote}`} className="qshare__img" />
      <button className="btn btn--primary btn--wide" onClick={async () => { const r = await shareCard(file!); if (r === 'saved') toast('הכרטיס נשמר בהורדות') }}>
        <IconShare size={17} /> שתף
      </button>
    </div>
  )
}
