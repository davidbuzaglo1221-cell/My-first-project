import { useEffect, useRef } from 'react'

/**
 * A few autumn leaves carried across the evening by the wind, behind everything.
 * Quiet on purpose: a dozen leaves, slow gusts, dim. Off for reduced motion, paused when the app is hidden.
 */
const COLORS = ['#c8540c', '#e07a1c', '#a8430a', '#d99a3a', '#7a3208']

interface Leaf { x: number; y: number; s: number; vx: number; vy: number; rot: number; spin: number; flip: number; fs: number; c: string; a: number }

export function Leaves() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cv = ref.current!, ctx = cv.getContext('2d')!
    let w = 0, h = 0, raf = 0, last = performance.now(), t = 0
    const dpr = Math.min(2, devicePixelRatio || 1)
    const size = () => { w = innerWidth; h = innerHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size()
    const spawn = (anywhere: boolean): Leaf => ({
      x: anywhere ? Math.random() * w : -30 - Math.random() * w * 0.3,
      y: anywhere ? Math.random() * h : Math.random() * h * 0.8,
      s: 7 + Math.random() * 9, vx: 18 + Math.random() * 22, vy: 10 + Math.random() * 14,
      rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 1.6, flip: Math.random() * 6.28, fs: 1 + Math.random() * 2,
      c: COLORS[(Math.random() * COLORS.length) | 0], a: 0.28 + Math.random() * 0.32,
    })
    const leaves = Array.from({ length: w < 500 ? 11 : 16 }, () => spawn(true))
    const draw = (l: Leaf) => {
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); ctx.scale(1, Math.cos(l.flip) * 0.85 + 0.15)
      ctx.globalAlpha = l.a; ctx.fillStyle = l.c
      ctx.beginPath(); ctx.moveTo(-l.s, 0)
      ctx.quadraticCurveTo(-l.s * 0.2, -l.s * 0.62, l.s, 0); ctx.quadraticCurveTo(-l.s * 0.2, l.s * 0.62, -l.s, 0); ctx.fill()
      ctx.globalAlpha = l.a * 0.6; ctx.strokeStyle = '#2a1206'; ctx.lineWidth = 0.7
      ctx.beginPath(); ctx.moveTo(-l.s * 1.25, 0); ctx.lineTo(l.s * 0.85, 0); ctx.stroke(); ctx.restore()
    }
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt
      const gust = 1 + 0.9 * Math.max(0, Math.sin(t * 0.35)) ** 3 // every half minute or so the wind picks up
      ctx.clearRect(0, 0, w, h)
      for (let i = 0; i < leaves.length; i++) {
        const l = leaves[i]
        l.x += (l.vx * gust + Math.sin(t * 0.8 + l.flip) * 8) * dt
        l.y += (l.vy + Math.sin(t * 1.3 + l.rot) * 10) * dt
        l.rot += l.spin * gust * dt; l.flip += l.fs * gust * dt
        if (l.x > w + 40 || l.y > h + 40) leaves[i] = spawn(false)
        draw(l)
      }
      raf = requestAnimationFrame(tick)
    }
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick) } }
    addEventListener('resize', size); document.addEventListener('visibilitychange', vis)
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); removeEventListener('resize', size); document.removeEventListener('visibilitychange', vis) }
  }, [])
  return <canvas ref={ref} className="leaves" aria-hidden="true" />
}
