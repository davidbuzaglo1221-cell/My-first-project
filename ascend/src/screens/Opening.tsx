import { useEffect, useRef, useState } from 'react'
import { books } from '../content'
import { store } from '../lib/store'

/**
 * The entrance, one orchestrated moment: the ribbon mark fills the screen, settles, shrinks and glides left,
 * and the name comes out of it. Returning users go straight in; the first visit waits for "כניסה".
 * A tap anywhere skips to the end. With reduced motion, the finished lockup simply appears.
 */
export function Opening({ onEnter }: { onEnter: () => void }) {
  const [first] = useState(() => !store.get().onboarded)
  const [phase, setPhase] = useState<'mark' | 'name' | 'ready' | 'leaving'>('mark')
  const mark = useRef<HTMLImageElement>(null)
  const slot = useRef<HTMLSpanElement>(null)
  const anim = useRef<Animation | undefined>(undefined)
  const left = useRef(false)
  const target = useRef('')
  const skipped = useRef(false)

  const enter = () => {
    if (left.current) return
    left.current = true
    setPhase('leaving')
    if (first) store.set({ onboarded: true }, { immediate: true })
    setTimeout(onEnter, 700)
  }

  useEffect(() => {
    const m = mark.current
    const s = slot.current
    if (!m || !s) return
    // Where the big centered mark lands: the small slot beside the name.
    const a = m.getBoundingClientRect()
    const b = s.getBoundingClientRect()
    const to = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px, ${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(${b.width / a.width})`
    target.current = to
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      m.style.transform = to
      setPhase('ready')
      const t = first ? undefined : setTimeout(enter, 900)
      return () => clearTimeout(t)
    }
    const timers: ReturnType<typeof setTimeout>[] = []
    let gone = false
    // Start only once the mark is decoded, so a slow network never skips the big moment (at most 1.2 s of waiting).
    Promise.race([m.decode().catch(() => {}), new Promise((r) => setTimeout(r, 1200))]).then(() => {
      if (gone || skipped.current) return
      anim.current = m.animate(
        [
          { transform: 'scale(0.8)', opacity: 0, filter: 'blur(16px)', offset: 0 },
          { transform: 'scale(1)', opacity: 1, filter: 'blur(0px)', offset: 0.3 },
          { transform: 'scale(1.035) rotate(-3deg)', opacity: 1, filter: 'blur(0px)', offset: 0.5 },
          { transform: to, opacity: 1, filter: 'blur(0px)', offset: 1 },
        ],
        { duration: 2700, easing: 'cubic-bezier(0.65, 0, 0.25, 1)', fill: 'forwards' },
      )
      timers.push(setTimeout(() => setPhase((p) => (p === 'mark' ? 'name' : p)), 2150))
      timers.push(setTimeout(() => setPhase((p) => (p === 'name' ? 'ready' : p)), 3100))
      if (!first) timers.push(setTimeout(enter, 4000))
    })
    return () => {
      gone = true
      timers.forEach(clearTimeout)
      anim.current?.cancel()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // A tap before the end jumps to the finished lockup; a tap after it goes in (for returning users).
  const skip = () => {
    if (phase === 'leaving') return
    if (phase === 'ready') return void (first || enter())
    skipped.current = true
    if (anim.current) anim.current.finish()
    else if (mark.current) Object.assign(mark.current.style, { transform: target.current, opacity: '1' })
    setPhase('ready')
  }

  const chapters = books.reduce((a, b) => a + b.lessons.length, 0)
  return (
    <div className={`intro is-${phase}`} onClick={skip} role="presentation">
      <div className="intro__aura" aria-hidden="true" />
      <img ref={mark} className="intro__mark" src="mark.webp" alt="" width={440} height={440} decoding="sync" />
      <div className="intro__lockup">
        <h1 className="intro__name">המסע שלי</h1>
        <span ref={slot} className="intro__slot" aria-hidden="true" />
      </div>
      <p className="intro__line">
        {books.length} ספרים · {chapters} פרקים · יום אחד בכל פעם
      </p>
      {first && (
        <button className="intro__enter" onClick={(e) => (e.stopPropagation(), enter())} tabIndex={phase === 'ready' ? 0 : -1}>
          כניסה
        </button>
      )}
    </div>
  )
}
