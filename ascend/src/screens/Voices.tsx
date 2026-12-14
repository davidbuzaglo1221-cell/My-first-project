import { useEffect, useRef, useState } from 'react'
import { activeVoices, currentVoice, pause as pausePlayer, setNarrator, voiceCoverage } from '../engine/player'
import { useStore } from '../lib/store'
import { IconCheck } from '../ui/Icons'
import { BackButton, PlayGlyph } from '../ui/Kit'
import { toast } from '../ui/uiState'

/**
 * The narrators, a woman and a man. Kore and Charon (Gemini 3.1, chosen by David by ear on 14.12.2026) replace Hila and
 * Avri as they record the library; until a chapter is recorded in the new voice, it plays in the old one of the same gender.
 */
const ALL_NARRATORS = [
  { id: 'kore', name: 'Kore', desc: 'קול נשי חם וכריזמטי, כמו חברה שמאמינה בך.', sample: 'voices/kore.mp3', before: 'הילה' },
  { id: 'charon', name: 'Charon', desc: 'קול גברי עמוק וכריזמטי, כמו חבר שמדבר איתך.', sample: 'voices/charon.mp3', before: 'אברי' },
  { id: 'hila', name: 'הילה', desc: 'קול נשי בעברית טבעית, צלול וחם. מקריאה את כל הספרים.', sample: 'voices/hila.mp3', before: '' },
  { id: 'avri', name: 'אברי', desc: 'קול גברי בעברית טבעית, ברור ובטוח. מקריא את כל הספרים.', sample: 'voices/avri.mp3', before: '' },
]
export const NARRATORS = ALL_NARRATORS.filter((n) => activeVoices().includes(n.id))

export function Voices() {
  useStore((s) => s.narrator)
  const chosen = currentVoice()
  // A narrator appears only once their recordings are in the app: no option that does not yet change what you hear.
  const shown = NARRATORS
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
      <p className="page-sub">שני קריינים, אישה וגבר. תקשיב לדוגמה ובחר.</p>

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
              <button
                className="vcard__play"
                // the sample file is made with the voice's first recorded book
                onClick={() => (ready > 0 ? toggle(v.id, v.sample) : toast(`הדוגמה של ${v.name} תגיע עם הספר הראשון שיוקלט בקול שלו.`))}
                aria-label={`${on ? 'עצור' : 'השמע'} את ${v.name}`}
              >
                <svg viewBox="0 0 100 100" className="vcard__ring" aria-hidden="true">
                  <circle cx="50" cy="50" r="46" pathLength={100} strokeDasharray={`${on ? progress * 100 : 0} 100`} strokeOpacity={on && progress > 0.005 ? 1 : 0} transform="rotate(-90 50 50)" />
                </svg>
                <PlayGlyph playing={on} size={22} />
              </button>
              <div className="vcard__body">
                <strong>{v.name}</strong>
                <span className="vcard__desc">{v.desc}</span>
                {ready < 1 && (
                  <span className="vcard__ready">
                    {ready > 0 ? (
                      <>
                        מוכן ב-<bdi>{Math.max(1, Math.round(ready * 100))}%</bdi> מהפרקים. {v.before ? `השאר בקול של ${v.before} עד שיוקלטו` : 'השאר בהקלטה'}
                      </>
                    ) : (
                      `ההקלטה בדרך. עד אז הפרקים בקול של ${v.before}`
                    )}
                  </span>
                )}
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
