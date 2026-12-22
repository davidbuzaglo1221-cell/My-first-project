import { useEffect, useRef } from 'react'
import sprites from '../assets/leaf-sprites.webp'

/**
 * A few real autumn leaves (cut out of photographs: plane, horse chestnut, sycamore, maple) carried by the wind, behind everything.
 * Quiet on purpose: a handful of leaves, slow gusts, dim. Off for reduced motion, paused when the app is hidden.
 */
const KINDS = 4 // sprites sit side by side in one strip of square cells

interface Leaf { x: number; y: number; s: number; vx: number; vy: number; rot: number; spin: number; flip: number; fs: number; k: number; a: number }

export function Leaves() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const cv = ref.current!, ctx = cv.getContext('2d')!
    const img = new Image()
    let w = 0, h = 0, raf = 0, last = performance.now(), t = 0, cell = 0
    const dpr = Math.min(2, devicePixelRatio || 1)
    const size = () => { w = innerWidth; h = cv.clientHeight || innerHeight; cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0) }
    size()
    const spawn = (anywhere: boolean): Leaf => ({
      x: anywhere ? Math.random() * w : -40 - Math.random() * w * 0.3,
      y: anywhere ? Math.random() * h : Math.random() * h * 0.8,
      s: 11 + Math.random() * 13, vx: 16 + Math.random() * 20, vy: 9 + Math.random() * 13,
      rot: Math.random() * 6.28, spin: (Math.random() - 0.5) * 1.4, flip: Math.random() * 6.28, fs: 0.8 + Math.random() * 1.8,
      k: (Math.random() * KINDS) | 0, a: 0.42 + Math.random() * 0.3, // dim enough that no word is ever lost behind a leaf
    })
    const leaves = Array.from({ length: w < 500 ? 8 : 13 }, () => spawn(true))
    const draw = (l: Leaf) => {
      const fold = Math.cos(l.flip) // the leaf turns over in the air: it thins to an edge, then shows its back
      ctx.save(); ctx.translate(l.x, l.y); ctx.rotate(l.rot); ctx.scale(1, fold * 0.88 + (fold < 0 ? -0.12 : 0.12))
      ctx.globalAlpha = l.a * (0.75 + 0.25 * Math.abs(fold)) // the back of a leaf catches less light
      ctx.drawImage(img, l.k * cell, 0, cell, cell, -l.s, -l.s, l.s * 2, l.s * 2)
      ctx.restore()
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
        if (l.x > w + 50 || l.y > h + 50) leaves[i] = spawn(false)
        draw(l)
      }
      raf = requestAnimationFrame(tick)
    }
    const vis = () => { cancelAnimationFrame(raf); if (!document.hidden && cell) { last = performance.now(); raf = requestAnimationFrame(tick) } }
    img.onload = () => { cell = img.naturalHeight; vis() }
    img.src = sprites
    addEventListener('resize', size); document.addEventListener('visibilitychange', vis)
    return () => { cancelAnimationFrame(raf); img.onload = null; removeEventListener('resize', size); document.removeEventListener('visibilitychange', vis) }
  }, [])
  return <canvas ref={ref} className="leaves" aria-hidden="true" />
}
