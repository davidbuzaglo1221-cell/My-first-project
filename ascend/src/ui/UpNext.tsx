import { useEffect, useState } from 'react'
import { lessonIndex } from '../content'
import { cancelUpNext, playUpNext, usePlayer } from '../engine/player'
import { IconCheck, IconClose, IconPlay } from './Icons'
import { showComplete } from './uiState'

/** The end of a chapter, made a moment: the finished chapter sealed in gold, the next one counting down
 *  (it starts by itself, like the next episode), and the recall of what you just heard one tap away. */
export function UpNext() {
  const p = usePlayer()
  const u = p.upNext
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    if (!u) return
    try {
      navigator.vibrate?.([8, 40, 14])
    } catch {
      /* no haptics */
    }
    const t = setInterval(() => setNow(Date.now()), 250)
    return () => clearInterval(t)
  }, [u?.at])
  if (!u) return null
  const next = lessonIndex[u.id]
  const prev = lessonIndex[u.from]
  if (!next) return null
  const total = 9000
  const left = Math.max(0, u.at - now)
  const secs = Math.ceil(left / 1000)
  const frac = 1 - left / total
  const R = 21
  const C = 2 * Math.PI * R
  const recall = () => {
    cancelUpNext()
    showComplete(u.from)
  }
  return (
    <div className="upnext" role="dialog" aria-label="הפרק הבא">
      {prev && (
        <p className="upnext__done">
          <span className="upnext__seal" aria-hidden="true">
            <IconCheck size={13} />
          </span>
          סיימת: {prev.lesson.title}
        </p>
      )}
      <div className="upnext__row">
        <button className="upnext__ring" onClick={playUpNext} aria-label={`לנגן עכשיו, מתחיל בעוד ${secs} שניות`}>
          <svg className="upnext__arc" viewBox="0 0 50 50" aria-hidden="true">
            <circle cx="25" cy="25" r={R} className="upnext__track" />
            <circle cx="25" cy="25" r={R} className="upnext__prog" style={{ strokeDasharray: C, strokeDashoffset: C * (1 - frac) }} />
          </svg>
          <IconPlay size={16} />
        </button>
        <div className="upnext__text">
          <small>
            הפרק הבא · {next.index + 1} מתוך {next.book.lessons.length}
          </small>
          <strong>{next.lesson.title}</strong>
          <span>מתחיל בעוד {secs}</span>
        </div>
        <button className="upnext__x" onClick={cancelUpNext} aria-label="לעצור כאן">
          <IconClose size={16} />
        </button>
      </div>
      <button className="upnext__recall" onClick={recall}>
        קודם להיזכר ברעיון של הפרק
      </button>
    </div>
  )
}
