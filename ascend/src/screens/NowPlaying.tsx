import { wordOnScreen } from '../engine/karaoke'
import { Scene, calmPhoto } from '../ui/Scene'
import { streakOf } from '../lib/streak'
import { CATEGORY_PHOTO } from '../content/topics'
import { useEffect, useRef, useState } from 'react'
import { bookById, formatClock, lessonIndex } from '../content'
import { captionAt, currentVoice, setNarrator, jumpToSegment, neighbours, nextChapter, previousChapter, seek, setRate, setSleep, skip, toggle, usePlayer, load } from '../engine/player'
import { navigate } from '../lib/router'
import { store, toggleSaved, useStore } from '../lib/store'
import { Backdrop, Cover, bookHue, coverUrl, hasRealCover } from '../ui/Cover'
import { useArtColors } from '../ui/artColors'
import { IconBack, IconBookmark, IconDown, IconForward, IconHeadphones, IconLyrics, IconMoon, IconNextTrack, IconPrevTrack, IconQueue } from '../ui/Icons'
import { PlayGlyph, Sheet } from '../ui/Kit'
import { closePlayer, showComplete, toast, useUI } from '../ui/uiState'
import { NARRATORS } from './Voices'

const RATES = [0.75, 0.9, 1, 1.15, 1.25, 1.5, 1.75, 2]
const fmtRate = (r: number) => `${Number(r.toFixed(2))}×`
const Rate = ({ r }: { r: number }) => <bdi dir="ltr">{fmtRate(r)}</bdi>
type Pane = 'art' | 'lyrics' | 'queue'

/** The full player, built like Apple Music: artwork, title, scrubber, transport, and three panes (art, lyrics, up next). */
export function NowPlaying() {
  const { playerOpen } = useUI()
  const p = usePlayer()
  const skipBy = useStore((s) => s.settings.skip)
  const saved = useStore((s) => s.saved)
  const scenes = useStore((s) => streakOf(s).best >= 14)
  const [pane, setPane] = useState<Pane>('art')
  const [sheet, setSheet] = useState<null | 'sleep' | 'speed' | 'voice' | 'text'>(null)
  const cap = useStore((x) => x.captionScale ?? 1)
  useStore((s) => s.narrator)
  const voiceNow = NARRATORS.find((n) => n.id === currentVoice())
  const [scrub, setScrub] = useState<number | null>(null)
  // While the bar is dragged, the attions and the lit word follow the finger, before the audio jumps there.
  const live = scrub != null && p.mode === 'file' ? captionAt(scrub) : { segment: p.segment, word: p.word, wordCount: p.wordCount }
  const [drag, setDrag] = useState(0)
  const startY = useRef<number | null>(null)
  const lyricsRef = useRef<HTMLDivElement>(null)
  const [, force] = useState(0)

  useEffect(() => {
    if (!p.sleepAt) return
    const t = setInterval(() => force((n) => n + 1), 1000)
    return () => clearInterval(t)
  }, [p.sleepAt])

  // Keep the current line in view, like synced lyrics.
  useEffect(() => {
    if (pane !== 'lyrics') return
    // Instant while the bar is dragged (the text must keep up with the finger), smooth while listening.
    lyricsRef.current?.querySelector('.is-now')?.scrollIntoView({ block: 'center', behavior: scrub != null ? 'auto' : 'smooth' })
  }, [live.segment, pane])

  const t = p.track
  const book = t?.bookId ? bookById[t.bookId] : undefined
  const [c1, c2, c3] = useArtColors(book && hasRealCover(book.id) ? coverUrl(book.id) : undefined)
  const ref = t ? lessonIndex[t.id] : undefined
  const playing = p.status === 'playing'
  const pos = scrub ?? p.position
  const ratio = p.duration ? Math.min(1, pos / p.duration) : 0
  const hue = book ? bookHue(book) : 24
  const nb = neighbours(t?.id)
  const isSaved = !!book && saved.includes(book.id)

  const goBook = () => {
    if (!book) return
    closePlayer()
    setTimeout(() => navigate(`/book/${book.id}`), 60)
  }
  // Swipe down on the top part to dismiss.
  const onTouchStart = (e: React.TouchEvent) => (startY.current = e.touches[0].clientY)
  const onTouchMove = (e: React.TouchEvent) => startY.current != null && setDrag(Math.max(0, e.touches[0].clientY - startY.current))
  const onTouchEnd = () => {
    if (drag > 120) closePlayer()
    setDrag(0)
    startY.current = null
  }

  return (
    <div
      className={`np2 ${playerOpen ? 'is-open' : ''} ${playing ? 'is-playing' : ''} np2--${pane}`}
      inert={!playerOpen || undefined}
      role="dialog"
      aria-label="מתנגן עכשיו"
      style={{ ['--hue' as string]: hue, ['--cap' as string]: String(cap), transform: drag ? `translateY(${drag}px)` : undefined, transition: drag ? 'none' : undefined }}
    >
      {t && (
        <>
          <div className="np2__bg" aria-hidden="true">
            {book ? <Backdrop book={book} /> : t.kind === 'calm' ? <Scene img={calmPhoto(t.id, scenes)} live={playing} breath={0.6} dur={5} className="scene--np" /> : <div className="backdrop backdrop--tone" />}
          </div>
          {/* Apple Music style: the artwork's own colours, drifting slowly behind everything */}
          <div className="np2__mesh" aria-hidden="true" style={{ ['--c1' as string]: c1, ['--c2' as string]: c2, ['--c3' as string]: c3 }}>
            <i />
            <i />
            <i />
          </div>
          {book && CATEGORY_PHOTO[book.category] && (
            <div className="np2__world" aria-hidden="true">
              <img src={`photos/${CATEGORY_PHOTO[book.category].img}.webp`} alt="" decoding="async" />
            </div>
          )}

          <header className="np2__head" onTouchStart={onTouchStart} onTouchMove={onTouchMove} onTouchEnd={onTouchEnd}>
            <span className="np2__grab" aria-hidden="true" />
            <button className="np2__icon" onClick={closePlayer} aria-label="מזער נגן">
              <IconDown size={24} />
            </button>
            <button className="np2__from" onClick={goBook} disabled={!book}>
              <small>{t.kind === 'calm' ? 'מנגן מתוך' : 'מנגן מתוך הספר'}</small>
              <strong>{t.subtitle}</strong>
            </button>
            {book ? (
              <button className={`np2__icon ${isSaved ? 'is-on' : ''}`} onClick={() => toggleSaved(book.id)} aria-label={isSaved ? 'הסר משמורים' : 'שמור'}>
                <IconBookmark size={21} filled={isSaved} />
              </button>
            ) : (
              <span className="np2__icon" />
            )}
          </header>

          <main className="np2__main">
            {pane === 'art' && (
              <div className="np2__art">
                {book ? (
                  <Cover book={book} size="xl" className="np2__cover" />
                ) : t.kind === 'calm' ? (
                  <div className={`np__calmart ${playing ? 'is-on' : ''}`} aria-hidden="true">
                    <img src={`photos/${calmPhoto(t.id, scenes)}.webp`} alt="" decoding="async" />
                    <span className="np__calmart__glow" />
                  </div>
                ) : (
                  <div className="cover cover--xl np2__cover np__cover--file">
                    <IconHeadphones size={56} />
                  </div>
                )}
              </div>
            )}

            {pane === 'lyrics' && p.segments.length > 0 && (
              <button className="np2__aa" onClick={() => setSheet('text')} aria-label="גודל הכתוביות">
                <span className="np2__aa-t" aria-hidden="true"><small>א</small>א</span>
              </button>
            )}
            {pane === 'lyrics' && (
              <div className="np2__lyrics" ref={lyricsRef}>
                {p.segments.length ? (
                  p.segments.map((s, i) => (
                    <button key={i} className={i === live.segment ? 'is-now' : i < live.segment ? 'is-past' : ''} onClick={() => jumpToSegment(i)}>
                      {i === live.segment ? <SpokenLine text={s} word={live.word} count={live.wordCount} /> : s}
                    </button>
                  ))
                ) : (
                  <p className="np2__empty">אין כתוביות להקלטה הזאת.</p>
                )}
              </div>
            )}

            {pane === 'queue' && (
              <div className="np2__queue">
                {ref && (
                  <>
                    <p className="np2__qlabel">מתנגן עכשיו</p>
                    <div className="qrow is-now">
                      <span className="qrow__n">{ref.index + 1}</span>
                      <span className="qrow__t">{ref.lesson.title}</span>
                      <span className="qrow__d">{formatClock(Math.max(0, p.duration - p.position))}-</span>
                    </div>
                    <p className="np2__qlabel">הבא בתור</p>
                    {nb.upNext.length ? (
                      nb.upNext.map((id) => (
                        <button key={id} className="qrow" onClick={() => load(id, { autoplay: true, from: 0 })}>
                          <span className="qrow__n">{lessonIndex[id].index + 1}</span>
                          <span className="qrow__t">{lessonIndex[id].lesson.title}</span>
                        </button>
                      ))
                    ) : (
                      <p className="np2__empty">זה הפרק האחרון בספר.</p>
                    )}
                  </>
                )}
                {!ref && <p className="np2__empty">אין פרקים נוספים בתור.</p>}
              </div>
            )}
          </main>

          <section className="np2__panel">
            <div className="np2__titles">
              <div>
                <h1 className="np2__title">{t.title}</h1>
                <p className="np2__sub">
                  {t.author}
                  {ref && ` · פרק ${ref.index + 1} מתוך ${ref.book.lessons.length}`}
                </p>
              </div>
            </div>

            {pane === 'art' && p.segments.length > 0 && (
              <button className="np2__line" onClick={() => setPane('lyrics')} aria-live="polite">
                <span key={live.segment}><SpokenLine text={p.segments[live.segment]} word={live.word} count={live.wordCount} /></span>
              </button>
            )}

            <div className={`np2__scrub ${scrub != null ? 'is-active' : ''}`}>
              <Scrubber
                ratio={ratio}
                duration={p.duration}
                label={`${formatClock(pos)} מתוך ${formatClock(p.duration)}`}
                onScrub={(t) => setScrub(t)}
                onCommit={(t) => (seek(t), setScrub(null))}
              />
              <div className="np2__times">
                <span>{formatClock(pos)}</span>
                <span>-{formatClock(Math.max(0, p.duration - pos))}</span>
              </div>
            </div>

            <div className="np2__transport">
              {/* Media controls are never mirrored, as on iOS: back on the left, forward on the right. */}
              <button className="np2__t np2__t--ch" onClick={previousChapter} aria-label="פרק קודם" disabled={!ref && !t}>
                <IconNextTrack size={26} />
              </button>
              <button className="np2__t np2__t--skip" onClick={() => skip(-skipBy)} aria-label={`אחורה ${skipBy} שניות`}>
                <IconBack size={38} seconds={skipBy} />
              </button>
              <button className="np2__play" onClick={toggle} aria-label={playing ? 'השהה' : 'נגן'}>
                <PlayGlyph playing={playing} size={56} />
              </button>
              <button className="np2__t np2__t--skip" onClick={() => skip(skipBy)} aria-label={`קדימה ${skipBy} שניות`}>
                <IconForward size={38} seconds={skipBy} />
              </button>
              <button className="np2__t np2__t--ch" onClick={nextChapter} aria-label="פרק הבא" disabled={!nb.next}>
                <IconPrevTrack size={26} />
              </button>
            </div>

            <div className="np2__tools">
              <button className="np2__tool np2__tool--rate" onClick={() => setSheet('speed')} aria-label={`מהירות ${fmtRate(p.rate)}`}>
                <Rate r={p.rate} />
              </button>
              {t.kind !== 'calm' && t.kind !== 'file' && (
                <button className="np2__tool np2__tool--voice" onClick={() => setSheet('voice')} aria-label={`קריין: ${voiceNow?.name ?? ''}`}>
                  {voiceNow?.name ?? 'קריין'}
                </button>
              )}
              <button className={`np2__tool ${pane === 'lyrics' ? 'is-on' : ''}`} onClick={() => setPane(pane === 'lyrics' ? 'art' : 'lyrics')} aria-label="כתוביות" aria-pressed={pane === 'lyrics'}>
                <IconLyrics size={22} />
              </button>
              <button className={`np2__tool ${pane === 'queue' ? 'is-on' : ''}`} onClick={() => setPane(pane === 'queue' ? 'art' : 'queue')} aria-label="הבא בתור" aria-pressed={pane === 'queue'}>
                <IconQueue size={22} />
              </button>
              <button className={`np2__tool ${p.sleepAt || p.sleepEndOfTrack ? 'is-on' : ''}`} onClick={() => setSheet('sleep')} aria-label="טיימר שינה">
                {p.sleepAt ? <small>{formatClock((p.sleepAt - Date.now()) / 1000)}</small> : <IconMoon size={20} />}
              </button>
            </div>

            {ref && (
              <div className="np2__extra">
                <p className="np2__take">
                  <span>הרעיון במשפט</span>
                  {ref.lesson.takeaway}
                </p>
                <button className="link" onClick={() => showComplete(t.id)}>
                  לתרגיל של הפרק
                </button>
              </div>
            )}
          </section>

          <Sheet open={sheet === 'voice'} onClose={() => setSheet(null)} label="קריין">
            <h3 className="sheet__title">מי יקריא לך?</h3>
            <div className="voicepick">
              {NARRATORS.map((n) => (
                <button key={n.id} className={`voicepick__row ${voiceNow?.id === n.id ? 'is-on' : ''}`} onClick={() => (setNarrator(n.id), setSheet(null), toast(`הקריין שלך: ${n.name}`))}>
                  <strong>{n.name}</strong>
                  <span>{n.desc}</span>
                </button>
              ))}
            </div>
          </Sheet>

          <Sheet open={sheet === 'text'} onClose={() => setSheet(null)} label="גודל הכתוביות">
            <h3 className="sheet__title">גודל הכתוביות</h3>
            <div className="capsize" role="radiogroup" aria-label="גודל הכתוביות">
              {CAPTION_SIZES.map((c) => (
                <button key={c.v} role="radio" aria-checked={cap === c.v} className={`capsize__opt ${cap === c.v ? 'is-on' : ''}`} onClick={() => store.set({ captionScale: c.v }, { immediate: true })}>
                  <span className="capsize__a" style={{ fontSize: `${Math.round(17 * c.v)}px` }}>א</span>
                  <span>{c.label}</span>
                </button>
              ))}
            </div>
            <p className="capsize__preview" style={{ ['--cap' as string]: String(cap) }}>
              {p.segments[p.segment] ?? 'כך ייראו הכתוביות בזמן ההאזנה.'}
            </p>
          </Sheet>

          <Sheet open={sheet === 'speed'} onClose={() => setSheet(null)} label="מהירות השמעה">
            <h3 className="sheet__title">מהירות השמעה</h3>
            <div className="choice-grid">
              {RATES.map((r) => (
                <button key={r} className={`choice ${Math.abs(p.rate - r) < 0.01 ? 'is-on' : ''}`} onClick={() => (setRate(r), setSheet(null))}>
                  <Rate r={r} />
                </button>
              ))}
            </div>
          </Sheet>

          <Sheet open={sheet === 'sleep'} onClose={() => setSheet(null)} label="טיימר שינה">
            <h3 className="sheet__title">טיימר שינה</h3>
            <div className="choice-grid">
              {[5, 10, 15, 30, 45, 60].map((m) => (
                <button key={m} className="choice" onClick={() => (setSleep(m), setSheet(null))}>
                  {m} דק׳
                </button>
              ))}
              <button className={`choice ${p.sleepEndOfTrack ? 'is-on' : ''}`} onClick={() => (setSleep('end'), setSheet(null))}>
                סוף הפרק
              </button>
              {(p.sleepAt || p.sleepEndOfTrack) && (
                <button className="choice choice--quiet" onClick={() => (setSleep(null), setSheet(null))}>
                  בטל טיימר
                </button>
              )}
            </div>
          </Sheet>
        </>
      )}
    </div>
  )
}

/** Caption sizes: the default and three larger steps, for reading from arm's length or in the car. */
const CAPTION_SIZES = [
  { v: 0.85, label: 'קטן' },
  { v: 1, label: 'רגיל' },
  { v: 1.2, label: 'גדול' },
  { v: 1.45, label: 'גדול מאוד' },
]

/** The scrubber, like Spotify's: a round handle you can grab anywhere on the bar, that grows under the finger,
 * follows it smoothly, and jumps there when you let go. Left to right, like the transport under it (as on iOS). */
function Scrubber({ ratio, duration, label, onScrub, onCommit }: { ratio: number; duration: number; label: string; onScrub: (t: number) => void; onCommit: (t: number) => void }) {
  const bar = useRef<HTMLDivElement>(null)
  const last = useRef(0)
  const at = (x: number) => {
    const r = bar.current!.getBoundingClientRect()
    const f = Math.min(1, Math.max(0, (x - r.left) / r.width))
    return (last.current = f * (duration || 0))
  }
  return (
    <div
      ref={bar}
      className="scrub"
      role="slider"
      tabIndex={0}
      aria-label="מיקום בפרק"
      aria-valuemin={0}
      aria-valuemax={Math.round(duration)}
      aria-valuenow={Math.round(ratio * duration)}
      aria-valuetext={label}
      style={{ ['--v' as string]: String(ratio) }}
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        onScrub(at(e.clientX))
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && onScrub(at(e.clientX))}
      onPointerUp={(e) => {
        if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
        e.currentTarget.releasePointerCapture(e.pointerId)
        onCommit(at(e.clientX))
      }}
      onPointerCancel={() => onCommit(last.current)}
      onKeyDown={(e) => {
        const d = e.key === 'ArrowRight' ? 5 : e.key === 'ArrowLeft' ? -5 : 0
        if (d) (e.preventDefault(), onCommit(Math.max(0, Math.min(duration, ratio * duration + d))))
      }}
    >
      <span className="scrub__track">
        <span className="scrub__fill" />
      </span>
      <span className="scrub__knob" />
    </div>
  )
}

/** The sentence being said, word by word: words already spoken are lit, the current word glows (karaoke-style). */
function SpokenLine({ text, word, count }: { text: string; word: number; count: number }) {
  const words = text.split(/\s+/).filter(Boolean)
  if (!count) return <>{text}</>
  const at = wordOnScreen(word, count, words.length)
  return (
    <>
      {words.map((w, k) => (
        <span key={k} className={k < at ? 'wd is-said' : k === at ? 'wd is-word' : 'wd'}>
          {w}{k < words.length - 1 ? ' ' : ''}
        </span>
      ))}
    </>
  )
}
