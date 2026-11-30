import type { CSSProperties } from 'react'

/** Calm photographs the meditations live in: a candle, a window, the city at night, lanterns, light on stone. */
export const CALM_PHOTOS = ['evening', 'calm', 'sleep', 'evening2', 'welcome', 'inner-power']
/** Opened by the fourteen-day streak reward. */
export const UNLOCKED_PHOTOS = ['home', 'entrance', 'summit', 'focus']
export const calmPhoto = (id: string, unlocked = false) => {
  let h = 0
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const pool = unlocked ? [...CALM_PHOTOS, ...UNLOCKED_PHOTOS] : CALM_PHOTOS
  return pool[h % pool.length]
}

/* Dust in the light: fixed positions so it never jumps between renders. */
const MOTES = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 37 + 11) % 100,
  y: (i * 53 + 7) % 100,
  s: 1.5 + ((i * 7) % 5) * 0.6,
  d: 14 + ((i * 11) % 12),
  delay: -((i * 13) % 20),
}))

/**
 * A cinematic place to breathe in: a real photograph drifting very slowly, a soft light that swells with
 * the breath (`breath` 0..1, eased over `dur` seconds), dust floating in the beam, and a deep vignette.
 */
export function Scene({ img, breath = 0.5, dur = 4, live = true, className = '' }: { img: string; breath?: number; dur?: number; live?: boolean; className?: string }) {
  return (
    <div className={`scene ${live ? 'is-live' : ''} ${className}`} aria-hidden="true" style={{ ['--b' as string]: breath, ['--bd' as string]: `${dur}s` } as CSSProperties}>
      <img className="scene__img" src={`photos/${img}.webp`} alt="" decoding="async" />
      <span className="scene__light" />
      <span className="scene__motes">
        {MOTES.map((m, i) => (
          <i key={i} style={{ left: `${m.x}%`, top: `${m.y}%`, width: m.s, height: m.s, animationDuration: `${m.d}s`, animationDelay: `${m.delay}s` }} />
        ))}
      </span>
      <span className="scene__shade" />
    </div>
  )
}
