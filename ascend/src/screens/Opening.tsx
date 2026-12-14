import { useEffect, useRef, useState } from 'react'
import { books } from '../content'
import { dayKey } from '../lib/dates'
import { haptic } from '../lib/haptics'
import { store } from '../lib/store'

/**
 * The entrance, one orchestrated moment: the Forever ribbon fills the middle of the screen as a big circle, shrinks to
 * its final size, then rolls left like a wheel, and "המסע שלי" comes out from behind it, in reading order.
 * "כניסה" dives through the ribbon into the app. Returning users go straight in; a tap anywhere skips to the end.
 * With reduced motion, the finished lockup simply appears.
 */
const ROLL = 4400

export function Opening({ onEnter }: { onEnter: () => void }) {
  const [first] = useState(() => !store.get().onboarded)
  // The first open of each day waits for a tap on the entry button: that touch also unlocks the sound of the streak's fireworks.
  const [gate] = useState(() => first || store.get().streakEntry !== dayKey())
  const [phase, setPhase] = useState<'mark' | 'name' | 'ready' | 'leaving'>('mark')
  const mark = useRef<HTMLImageElement>(null)
  const name = useRef<HTMLHeadingElement>(null)
  const slot = useRef<HTMLSpanElement>(null)
  const anims = useRef<Animation[]>([])
  const end = useRef({ mark: '', clip: '' })
  const left = useRef(false)
  const skipped = useRef(false)

  const enter = () => {
    if (left.current) return
    left.current = true
    haptic([14, 40, 22])
    setPhase('leaving')
    if (first) store.set({ onboarded: true }, { immediate: true })
    // Dive through the ribbon: it grows past the screen edges while the intro fades.
    const m = mark.current
    if (m && end.current.mark && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      m.animate([{ transform: end.current.mark, opacity: 1 }, { transform: end.current.mark.replace(/scale\([^)]*\)/, 'scale(9)'), opacity: 0 }], {
        duration: 760,
        easing: 'cubic-bezier(0.7, 0, 0.84, 0)',
        fill: 'forwards',
      })
    }
    setTimeout(onEnter, 720)
  }

  useEffect(() => {
    const m = mark.current
    const s = slot.current
    const n = name.current
    if (!m || !s || !n) return
    const a = m.getBoundingClientRect()
    const b = s.getBoundingClientRect()
    const t = n.getBoundingClientRect()
    const k = b.width / a.width
    const ax = a.left + a.width / 2
    const ay = a.top + a.height / 2
    const by = b.top + b.height / 2 - ay
    const bx = b.left + b.width / 2 - ax
    // Rolling starts over the first letter (the right end, Hebrew reads from there) and ends in the slot.
    const rx = t.right - b.width / 2 - ax
    const turn = (-(rx - bx) / (b.width / 2)) * (180 / Math.PI) // a wheel rolling left turns counter-clockwise
    const at = (x: number, sc: number, deg: number) => `translate(${x}px, ${by}px) scale(${sc}) rotate(${deg}deg)`
    end.current.mark = at(bx, k, turn)
    // The name is uncovered up to the circle's centre: whatever the circle has passed is visible.
    const clip = (cx: number) => `inset(-40px -40px -40px ${cx + ax - t.left}px)`
    end.current.clip = clip(bx)
    const hidden = `inset(-40px -40px -40px ${t.width + 40}px)` // nothing shows until the circle sits on the first letter
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      m.style.transform = end.current.mark
      m.style.opacity = '1'
      n.style.clipPath = end.current.clip
      setPhase('ready')
      const tm = gate ? undefined : setTimeout(enter, 900)
      return () => clearTimeout(tm)
    }
    const timers: ReturnType<typeof setTimeout>[] = []
    let gone = false
    const roll = 'cubic-bezier(0.42, 0, 0.18, 1)'
    // Start only once the mark is decoded, so a slow network never skips the big moment (at most 1.2 s of waiting).
    Promise.race([m.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1200))]).then(() => {
      if (gone || skipped.current) return
      anims.current = [
        m.animate(
          [
            { transform: 'translate(0px, 0px) scale(1.14) rotate(8deg)', opacity: 0, filter: 'blur(14px)', offset: 0 },
            { transform: 'translate(0px, 0px) scale(1) rotate(0deg)', opacity: 1, filter: 'blur(0px)', offset: 0.14, easing: 'ease-in-out' },
            { transform: 'translate(0px, 0px) scale(1.03) rotate(0deg)', opacity: 1, filter: 'blur(0px)', offset: 0.34, easing: 'cubic-bezier(0.65, 0, 0.35, 1)' },
            { transform: at(rx, k, 0), opacity: 1, filter: 'blur(0px)', offset: 0.56 },
            { transform: at(rx, k, 0), opacity: 1, filter: 'blur(0px)', offset: 0.6, easing: roll },
            { transform: end.current.mark, opacity: 1, filter: 'blur(0px)', offset: 1 },
          ],
          { duration: ROLL, fill: 'forwards' },
        ),
        n.animate(
          [
            { clipPath: hidden, offset: 0 },
            { clipPath: hidden, offset: 0.55 },
            { clipPath: clip(rx), offset: 0.56 },
            { clipPath: clip(rx), offset: 0.6, easing: roll },
            { clipPath: end.current.clip, offset: 1 },
          ],
          { duration: ROLL, fill: 'forwards' },
        ),
      ]
      timers.push(setTimeout(() => haptic(6), ROLL * 0.6))
      timers.push(setTimeout(() => setPhase((p) => (p === 'mark' ? 'name' : p)), ROLL))
      timers.push(setTimeout(() => setPhase((p) => (p === 'name' ? 'ready' : p)), ROLL + 450))
      if (!gate) timers.push(setTimeout(enter, ROLL + 1100))
    })
    return () => {
      gone = true
      timers.forEach(clearTimeout)
      anims.current.forEach((x) => x.cancel())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A tap before the end jumps to the finished lockup; a tap after it goes in (for returning users).
  const skip = () => {
    if (phase === 'leaving') return
    if (phase === 'ready') return void (gate || enter())
    skipped.current = true
    if (anims.current.length) anims.current.forEach((x) => x.finish())
    else {
      if (mark.current) Object.assign(mark.current.style, { transform: end.current.mark, opacity: '1' })
      if (name.current) name.current.style.clipPath = end.current.clip
    }
    setPhase('ready')
  }

  const chapters = books.reduce((a, b) => a + b.lessons.length, 0)
  return (
    <div className={`intro is-${phase}`} onClick={skip} role="presentation">
      <div className="intro__aura" aria-hidden="true" />
      <div className="intro__lockup">
        <h1 ref={name} className="intro__name">
          המסע שלי
        </h1>
        <span ref={slot} className="intro__slot" aria-hidden="true" />
      </div>
      <img ref={mark} className="intro__mark" src="mark.webp" alt="" width={440} height={440} decoding="sync" />
      <p className="intro__line">
        {books.length} ספרים · {chapters} פרקים · יום אחד בכל פעם
      </p>
      {gate && (
        <button className="intro__enter" onClick={(e) => (e.stopPropagation(), enter())} tabIndex={phase === 'ready' ? 0 : -1}>
          <span>כניסה</span>
        </button>
      )}
    </div>
  )
}
