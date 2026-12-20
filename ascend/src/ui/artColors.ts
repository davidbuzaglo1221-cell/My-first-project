import { useEffect, useState } from 'react'

/**
 * The artwork's own palette, Apple Music style: three colours sampled from the cover, darkened for white text,
 * cached per image. Falls back to the app's emerald when the image cannot be read.
 */
const cache = new Map<string, string[]>()
const FALLBACK = ['#3a1c0a', '#1c0d05', '#120a06']

function pick(data: Uint8ClampedArray) {
  const buckets = new Map<number, { r: number; g: number; b: number; n: number; s: number }>()
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i], g = data[i + 1], b = data[i + 2]
    const max = Math.max(r, g, b), min = Math.min(r, g, b)
    const l = (max + min) / 510
    if (l < 0.06 || l > 0.94) continue
    const s = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255))
    const h = max === min ? 0 : max === r ? ((g - b) / (max - min) + 6) % 6 : max === g ? (b - r) / (max - min) + 2 : (r - g) / (max - min) + 4
    const key = s < 0.12 ? 99 : Math.round(h * 2) // 12 hue buckets + greys
    const k = buckets.get(key) ?? { r: 0, g: 0, b: 0, n: 0, s: 0 }
    k.r += r; k.g += g; k.b += b; k.n++; k.s += s
    buckets.set(key, k)
  }
  const ranked = [...buckets.values()].sort((a, b) => b.n * (0.4 + b.s / b.n) - a.n * (0.4 + a.s / a.n)).slice(0, 3)
  const dark = (k: { r: number; g: number; b: number; n: number }) => {
    // the cover's lightness, in the ember hue (the app has one colour; a blue cover must not paint the player blue)
    const l = Math.round(((Math.max(k.r, k.g, k.b) + Math.min(k.r, k.g, k.b)) / k.n / 510) * 55)
    return `hsl(24 62% ${Math.max(6, Math.min(26, l))}%)`
  }
  const out = ranked.map(dark)
  while (out.length < 3) out.push(out[out.length - 1] ?? FALLBACK[out.length])
  return out
}

export function useArtColors(src?: string) {
  const [colors, setColors] = useState<string[]>(() => (src && cache.get(src)) || FALLBACK)
  useEffect(() => {
    if (!src) return setColors(FALLBACK)
    const hit = cache.get(src)
    if (hit) return setColors(hit)
    let live = true
    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      try {
        const c = document.createElement('canvas')
        c.width = 24
        c.height = 36
        const ctx = c.getContext('2d', { willReadFrequently: true })!
        ctx.drawImage(img, 0, 0, 24, 36)
        const p = pick(ctx.getImageData(0, 0, 24, 36).data)
        cache.set(src, p)
        if (live) setColors(p)
      } catch {
        if (live) setColors(FALLBACK)
      }
    }
    img.src = src
    return () => {
      live = false
    }
  }, [src])
  return colors
}
