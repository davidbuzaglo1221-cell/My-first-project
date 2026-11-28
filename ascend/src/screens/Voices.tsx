import { useEffect, useRef, useState } from 'react'
import { currentVoice, pause as pausePlayer, setNarrator, voiceCoverage } from '../engine/player'
import { useStore } from '../lib/store'
import { IconCheck } from '../ui/Icons'
import { BackButton, PlayGlyph } from '../ui/Kit'
import { toast } from '../ui/uiState'

/**
 * The two narrators: Danit and Itamar, cloned from David's recordings with F5-TTS Hebrew (Apache-2.0) and checked with
 * Hebrew speech recognition (2.3% word errors). Chapters still being recorded play in the earlier voice of the same
 * gender until their recording lands, so choosing never leaves a chapter silent.
 */
export const NARRATORS = [
  { id: 'danit', name: 'דנית', desc: 'קול נשי טבעי, צלול ורגוע. הקול מהמדיטציה, מקריא את כל הספרים.', sample: 'voices/danit-clone.mp3' },
  { id: 'itamar', name: 'איתמר', desc: 'קול גברי עמוק וברור, מלא הבעה. מקריא את כל הספרים בביטחון.', sample: 'voices/itamar-clone.mp3' },
]

export function Voices() {
  useStore((s) => s.narrator)
  const chosen = currentVoice()
  const [playing, setPlaying] = useState<string>()
  const [progress, setProgress] = useState(0)
  const audio = useRef<HTMLAudioElement>(null)
  useEffect(() => () => audio.current?.pause(), [])

  function toggle(id: string, src: string) {
    const a = audio.current!
    if (playing === id) {
      a.pause()
      setPlaying(undefined)
      return
    }
    pausePlayer()
    a.src = src
    a.currentTime = 0
    setProgress(0)
    a.play().then(
      () => setPlaying(id),
      () => toast('לא הצלחנו לנגן את הדוגמה. נסה שוב.'),
    )
  }

  return (
    <div className="screen voices-screen">
      <header className="photohero">
        <img src="photos/evening2.webp" alt="" decoding="async" />
        <div className="photohero__top">
          <BackButton fallback="/settings" />
        </div>
        <div className="photohero__text">
          <span className="photohero__kicker">הקריין</span>
          <h1>הקול שילווה אותך</h1>
        </div>
      </header>
      <p className="page-sub">שני קריינים, שניהם מקריאים את כל הספרייה. תקשיב לדוגמה ובחר.</p>

      <audio
        ref={audio}
        preload="none"
        onTimeUpdate={(e) => {
          const a = e.currentTarget
          setProgress(a.duration ? a.currentTime / a.duration : 0)
        }}
        onEnded={() => (setPlaying(undefined), setProgress(0))}
      />

      <ul className="vcards">
        {NARRATORS.map((v) => {
          const on = playing === v.id
          const isChosen = chosen === v.id
          const ready = Math.min(1, voiceCoverage(v.id))
          return (
            <li key={v.id} className={`vcard ${on ? 'is-playing' : ''} ${isChosen ? 'is-chosen' : ''}`}>
              <button className="vcard__play" onClick={() => toggle(v.id, v.sample)} aria-label={`${on ? 'עצור' : 'השמע'} את ${v.name}`}>
                <svg viewBox="0 0 100 100" className="vcard__ring" aria-hidden="true">
                  <circle cx="50" cy="50" r="46" pathLength={100} strokeDasharray={`${on ? progress * 100 : 0} 100`} strokeOpacity={on && progress > 0.005 ? 1 : 0} transform="rotate(-90 50 50)" />
                </svg>
                <PlayGlyph playing={on} size={22} />
              </button>
              <div className="vcard__body">
                <strong>{v.name}</strong>
                <span className="vcard__desc">{v.desc}</span>
                {ready < 1 && <span className="vcard__ready">{ready > 0 ? `מוכן ב-${Math.round(ready * 100)}% מהפרקים, השאר בהקלטה` : 'בהקלטה עכשיו'}</span>}
              </div>
              <button
                className={`btn btn--sm ${isChosen ? 'btn--done' : 'btn--ghost'}`}
                onClick={() => (setNarrator(v.id), toast(`הקריין שלך: ${v.name}`))}
                aria-pressed={isChosen}
              >
                {isChosen ? (
                  <>
                    <IconCheck size={14} /> נבחר
                  </>
                ) : (
                  'בחר'
                )}
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
