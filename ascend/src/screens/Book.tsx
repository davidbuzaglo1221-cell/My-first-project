import { bookById, bookIdeas, bookSeconds, booksByCategory, categoryById, formatMinutes } from '../content'
import { load, usePlayer } from '../engine/player'
import { navigate } from '../lib/router'
import { store, toggleSaved, useStore } from '../lib/store'
import { Backdrop, Cover, bookHue } from '../ui/Cover'
import { IconBook, IconBookmark, IconDownload, IconSpark } from '../ui/Icons'
import { bookFiles, bookSaved, downloadBook, removeBook, useDownload } from '../lib/offline'
import { toast } from '../ui/uiState'
import { fullTexts } from '../content/fulltext'
import { BackButton, LessonRow, PlayGlyph, SectionHead, startLesson } from '../ui/Kit'
import { openPlayer } from '../ui/uiState'
import { NotFound } from './Explore'
import { bookPercent, chapterLearned } from '../lib/learn'
import { IconChat, IconPen, IconQuiz } from '../ui/Icons'
import { Learned } from '../ui/Books'
import { NoteEditor } from './Notebook'
import { useState } from 'react'
import { gains } from '../content/gains'

/** Asking the book needs Claude around the page; a standalone install hides it. */
const canAsk = !!(globalThis as unknown as { claude?: unknown }).claude

export function BookScreen({ id }: { id: string }) {
  const [note, setNote] = useState(false)
  const b = bookById[id]
  const s = useStore((x) => x)
  const p = usePlayer()
  if (!b) return <NotFound />
  const c = categoryById[b.category]
  const doneCount = b.lessons.filter((l) => s.progress[l.id]?.done).length
  const started = b.lessons.some((l) => s.progress[l.id])
  const nextLesson = b.lessons.find((l) => !s.progress[l.id]?.done) ?? b.lessons[0]
  const playingHere = p.track?.bookId === b.id && p.status === 'playing'
  const saved = s.saved.includes(b.id)
  const hue = bookHue(b)
  const related = booksByCategory(b.category).filter((x) => x.id !== b.id)
  const reading = s.reading?.[b.id]
  const full = !!fullTexts[b.id] || !!b.complete
  const pct = bookPercent(s, b)
  const best = s.quiz?.[`book:${b.id}`]?.best
  const notes = (s.notes ?? []).filter((n) => n.bookId === b.id).length
  const ideas = bookIdeas(b)
  // Open the reader at a chapter (book map): the reader resumes from the saved chapter.
  const readAt = (ch: number) => (store.set((x) => ({ reading: { ...x.reading, [b.id]: { ch, y: 0, last: Date.now() } } }), { immediate: true }), navigate(`/read/${b.id}`))

  return (
    <div className="screen book" style={{ ['--hue' as string]: hue }}>
      <div className="bhero">
        <div className="bhero__ambient" aria-hidden="true">
          <Backdrop book={b} />
        </div>
        <BackButton fallback="/explore" />
        {/* The book itself, turned to the side and a little open, floating over the rocks. */}
        <div className="book3d" aria-hidden="true">
          <div className="book3d__body">
            <span className="book3d__back" />
            <span className="book3d__spine" />
            <span className="book3d__pages" />
            <Cover book={b} size="xl" className="bhero__cover" />
          </div>
          <span className="book3d__shadow" />
        </div>
        {full && <span className="bhero__full">{b.complete ? 'כל הספר, רק העיקר. לקריאה ולהאזנה' : 'הספר המלא בעברית, לקריאה ולהאזנה'}</span>}
        <h1 className="bhero__title">{b.title}</h1>
        <p className="bhero__author">{b.author}</p>
        <p className="bhero__orig" lang="en" dir="ltr">
          {b.originalTitle}, {b.year < 0 ? `בערך ${-b.year} לפנה״ס` : b.year < 1000 ? `בערך ${b.year}` : b.year}
        </p>
        <div className="bhero__actions">
          <button className="btn btn--primary btn--big" onClick={() => startLesson(nextLesson.id)}>
            <PlayGlyph playing={playingHere} size={18} />
            {playingHere ? 'מתנגן' : started ? 'המשך האזנה' : full ? 'האזן לספר' : 'האזנה'}
          </button>
          <button className="btn btn--read btn--big" onClick={() => navigate(`/read/${b.id}`)}>
            <IconBook size={18} />
            {reading ? 'המשך קריאה' : full ? 'קרא את הספר' : 'קריאה'}
          </button>
        </div>
        <div className="bhero__row">
          <button className="quick" onClick={() => (load(`${b.id}-quick`, { autoplay: true, from: 0 }), openPlayer())}>
            <IconSpark size={16} />
            <span>הספר בדקה</span>
          </button>
          <OfflineButton bookId={b.id} />
          <button className={`icon-btn icon-btn--ring ${saved ? 'is-on' : ''}`} onClick={() => toggleSaved(b.id)} aria-pressed={saved} aria-label={saved ? 'הסר משמורים' : 'שמור לספרייה'}>
            <IconBookmark filled={saved} size={20} />
          </button>
        </div>
        <ul className="bhero__facts">
          <li>
            <strong>{b.lessons.length}</strong>
            <span>{full ? 'פרקים' : 'שיעורים'}</span>
          </li>
          {ideas > 0 && (
            <li>
              <strong>{ideas}</strong>
              <span>רעיונות</span>
            </li>
          )}
          <li>
            <strong>{formatMinutes(bookSeconds(b))}</strong>
            <span>האזנה</span>
          </li>
          <li>
            <strong>{b.level}</strong>
            <span>רמה</span>
          </li>
        </ul>
      </div>

      {gains[b.id] && (
        <section className="block gains" aria-labelledby="gains-h">
          <h2 id="gains-h" className="gains__h">מה תצא עם הספר הזה</h2>
          <ul className="gains__list">
            {gains[b.id].map((g) => <li key={g}>{g}</li>)}
          </ul>
        </section>
      )}

      <section className="block learnbox">
        <div className="learnbox__head">
          <span className="learnbox__pct">{pct}%</span>
          <span className="learnbox__label">{pct === 0 ? 'עוד לא התחלת את הספר' : pct >= 100 ? 'למדת את כל הספר' : 'מהספר כבר למדת'}</span>
        </div>
        <Learned value={pct} />
        <div className="tools3">
          <button className="tool" onClick={() => navigate(`/quiz/${b.id}`)}>
            <IconQuiz size={20} />
            <strong>מבחן</strong>
            <small>{best !== undefined ? `שיא: ${Math.round(best * 100)}%` : 'עשר שאלות'}</small>
          </button>
          {canAsk && (
            <button className="tool" onClick={() => navigate(`/ask/${b.id}`)}>
              <IconChat size={20} />
              <strong>שאל את הספר</strong>
              <small>כל שאלה, תשובה מהספר</small>
            </button>
          )}
          <button className="tool" onClick={() => setNote(true)}>
            <IconPen size={20} />
            <strong>פתק</strong>
            <small>{notes ? `${notes} פתקים` : 'מה למדתי'}</small>
          </button>
        </div>
      </section>

      <section className="block">
        <p className="book__tagline">{b.tagline}</p>
        <p className="book__why">{b.why}</p>
      </section>

      <section className="block">
        <SectionHead title={full ? 'פרקי הספר' : 'השיעורים'} sub={doneCount ? `${doneCount} מתוך ${b.lessons.length} הושלמו` : full ? 'כל הספר, פרק אחר פרק. כל פרק מסתיים בתרגיל מעשי' : 'כל שיעור מסתיים בתרגיל מעשי'} />
        <div className="list">
          {b.lessons.map((l, i) => (
            <div key={l.id} className={`chrow ${chapterLearned(s, l.id) >= 1 ? 'is-learned' : ''}`}>
              <LessonRow id={l.id} index={i + 1} showBook={false} />
              <button className="chrow__quiz" onClick={() => navigate(`/quiz/${b.id}/${l.id}`)} aria-label={`מבחן על ${l.title}`}>
                <IconQuiz size={17} />
              </button>
            </div>
          ))}
        </div>
      </section>

      {ideas > 0 && (
        <section className="block">
          <SectionHead title="מפת הספר" sub={`${b.lessons.length} פרקים · ${ideas} רעיונות מרכזיים. לחיצה פותחת את הפרק לקריאה`} />
          <ol className="bmap">
            {b.lessons.map((l, i) => (
              <li key={l.id}>
                <button className="bmap__ch" onClick={() => readAt(i)}>
                  <span className="bmap__n">{i + 1}</span>
                  <span className="bmap__body">
                    <strong>{l.title}</strong>
                    <span className="bmap__brief">{l.takeaway}</span>
                    {l.ideas?.length ? (
                      <span className="bmap__ideas">
                        {l.ideas.map((x) => (
                          <span key={x.h}>{x.h}</span>
                        ))}
                      </span>
                    ) : null}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="block">
        <SectionHead title="הספר בשלוש שורות" />
        <dl className="ideas">
          {b.ideas.map((i) => (
            <div key={i.title} className="idea">
              <dt>{i.title}</dt>
              <dd>{i.body}</dd>
            </div>
          ))}
        </dl>
      </section>

      {related.length > 0 && (
        <section className="block">
          <SectionHead title={`עוד ב${c.short}`} action="לכל התחום" onAction={() => navigate(`/explore/${c.id}`)} />
          <div className="shelf" role="list">
            {related.map((r) => (
              <button key={r.id} role="listitem" className="shelf__item" onClick={() => navigate(`/book/${r.id}`)}>
                <Cover book={r} size="md" />
                <span className="shelf__meta">{r.author}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      <NoteEditor open={note} onClose={() => setNote(false)} bookId={b.id} />
      <p className="legal">
        {b.complete ? 'הפרקים מסכמים את כל הספר בניסוח מקורי של המסע שלי, רק העיקר ובלי מילוי. הם אינם תרגום או קריינות של הטקסט המקורי.' : 'השיעורים הם הסברים מקוריים של הספריה על הרעיונות שבספר, ואינם קריינות או תרגום שלו.'}
      </p>
    </div>
  )
}

/** Save the whole book on the phone for listening without a network: a ring fills while it downloads. */
function OfflineButton({ bookId }: { bookId: string }) {
  const offline = useStore((x) => x.offline)
  const p = useDownload(bookId)
  if (!bookFiles(bookId).length || typeof caches === 'undefined') return null
  const on = bookSaved(bookId, offline ?? {})
  const busy = typeof p === 'number'
  const label = busy ? `מוריד, ${Math.round(p! * 100)} אחוז` : on ? 'שמור במכשיר. לחיצה מסירה' : 'הורד להאזנה בלי רשת'
  const go = async () => {
    if (busy) return
    if (on) {
      if (!window.confirm('להסיר את הספר מהמכשיר? אפשר להוריד שוב בכל רגע.')) return
      await removeBook(bookId)
      return toast('הספר הוסר מהמכשיר')
    }
    toast('מוריד את הספר. אפשר להמשיך להשתמש באפליקציה')
    const ok = await downloadBook(bookId)
    toast(ok ? 'הספר שמור במכשיר. אפשר להאזין גם בלי רשת' : 'ההורדה נעצרה. בדוק את החיבור ונסה שוב')
  }
  return (
    <button className={`icon-btn icon-btn--ring dlbtn ${on ? 'is-on' : ''} ${busy ? 'is-busy' : ''}`} onClick={go} aria-label={label} title={label} style={{ ['--p' as string]: String(busy ? p! : on ? 1 : 0) }}>
      {busy && (
        <svg className="dlbtn__ring" viewBox="0 0 40 40" aria-hidden="true">
          <circle cx="20" cy="20" r="18" pathLength={1} />
        </svg>
      )}
      <IconDownload size={20} done={on} />
    </button>
  )
}
