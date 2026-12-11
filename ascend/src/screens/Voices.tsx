import { useEffect, useRef, useState } from 'react'
import { currentVoice, pause as pausePlayer, setNarrator, voiceCoverage } from '../engine/player'
import { useStore } from '../lib/store'
import { IconCheck } from '../ui/Icons'
import { BackButton, PlayGlyph } from '../ui/Kit'
import { toast } from '../ui/uiState'

/**
 * The two narrators: Hila and Avri, Microsoft's native Hebrew neural voices (30.11.2026). The cloned voices did not
 * sound like native speakers, so every chapter was recorded again in these.
 */
export const NARRATORS = [
  { id: 'hila', name: 'הילה', desc: 'קול נשי בעברית טבעית, צלול וחם. מקריאה את כל הספרים.', sample: 'voices/hila.mp3' },
  { id: 'avri', name: 'אברי', desc: 'קול גברי בעברית טבעית, ברור ובטוח. מקריא את כל הספרים.', sample: 'voices/avri.mp3' },
  { id: 'yonatan', name: 'יונתן', desc: 'קול גברי בוגר וחי, הכי הרבה תנועה בקול. הגייה מדויקת.', sample: 'voices/yonatan.mp3' },
  { id: 'eitan', name: 'איתן', desc: 'קול גברי עמוק ורגוע, בטוח בעצמו.', sample: 'voices/eitan.mp3' },
  { id: 'sara', name: 'שרה', desc: 'קול נשי חם וצלול, בקצב חי.', sample: 'voices/sara.mp3' },
]

export function Voices() {
  useStore((s) => s.narrator)
  const chosen = currentVoice()
  // A narrator appears only once their recordings are in the app: no option that does not yet change what you hear.
  const shown = NARRATORS.filter((v) => v.id === 'hila' || v.id === 'avri' || voiceCoverage(v.id) > 0)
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
      <p className="page-sub">{shown.length === 2 ? 'שני קריינים' : `${shown.length} קריינים`}, כולם מקריאים את כל הספרייה. תקשיב לדוגמה ובחר.</p>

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
        {shown.map((v) => {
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
