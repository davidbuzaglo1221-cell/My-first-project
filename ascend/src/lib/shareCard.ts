/**
 * A quote card to share: the chapter's idea on deep black, ivory serif type, one gold accent.
 * 1080×1920 (stories and status), drawn on a canvas on the device, so nothing leaves the phone
 * until you choose where to send it.
 */
const W = 1080
const H = 1920
const INK = '#0b0a08'
const IVORY = '#efe9dc'
const GOLD = '#c9a15c'
const GOLD_HI = '#e9c98e'
const MUTED = 'rgba(239, 233, 220, 0.56)'
const SERIF = '"Frank Ruhl Libre", "Times New Roman", serif'
const SANS = 'Assistant, system-ui, sans-serif'

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const lines: string[] = []
  let line = ''
  for (const w of text.split(/\s+/)) {
    const t = line ? `${line} ${w}` : w
    if (ctx.measureText(t).width > max && line) {
      lines.push(line)
      line = w
    } else line = t
  }
  if (line) lines.push(line)
  return lines
}

export async function drawQuoteCard(quote: string, book: string, author: string) {
  try {
    await Promise.all([document.fonts.load(`500 80px ${SERIF}`, 'א'), document.fonts.load(`400 40px ${SERIF}`, 'א'), document.fonts.load(`600 30px ${SANS}`, 'א')])
  } catch {}
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')!
  ctx.direction = 'rtl'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'alphabetic'

  // Ground: deep black with one warm light from above, like a single spotlight on stone.
  ctx.fillStyle = INK
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W / 2, H * 0.3, 40, W / 2, H * 0.3, H * 0.62)
  glow.addColorStop(0, 'rgba(201, 161, 92, 0.20)')
  glow.addColorStop(0.45, 'rgba(201, 161, 92, 0.06)')
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  const floor = ctx.createLinearGradient(0, H * 0.7, 0, H)
  floor.addColorStop(0, 'rgba(0,0,0,0)')
  floor.addColorStop(1, 'rgba(0,0,0,0.55)')
  ctx.fillStyle = floor
  ctx.fillRect(0, 0, W, H)
  // Fine film grain, so the black reads as material, not as an empty screen.
  const g = ctx.getImageData(0, 0, W, H)
  for (let i = 0; i < g.data.length; i += 4) {
    const n = (Math.random() - 0.5) * 9
    g.data[i] += n
    g.data[i + 1] += n
    g.data[i + 2] += n
  }
  ctx.putImageData(g, 0, 0)

  // A thin gold frame.
  ctx.strokeStyle = 'rgba(201, 161, 92, 0.45)'
  ctx.lineWidth = 2
  ctx.strokeRect(72, 72, W - 144, H - 144)

  // Masthead.
  ctx.fillStyle = GOLD
  ctx.font = `600 30px ${SANS}`
  ctx.fillText('המסע שלי', W / 2, 190)
  ctx.fillRect(W / 2 - 28, 222, 56, 2)

  // The quote: as large as fits, never more than eight lines.
  const max = W - 260
  let size = 92
  let lines: string[] = []
  for (; size >= 52; size -= 4) {
    ctx.font = `500 ${size}px ${SERIF}`
    lines = wrap(ctx, quote, max)
    if (lines.length * size * 1.32 <= 900 && lines.length <= 8) break
  }
  const lh = size * 1.32
  const blockH = lines.length * lh
  const top = H * 0.5 - blockH / 2 - 40
  ctx.fillStyle = GOLD_HI
  ctx.font = `400 200px ${SERIF}`
  ctx.fillText('״', W / 2, top - 10)
  ctx.fillStyle = IVORY
  ctx.font = `500 ${size}px ${SERIF}`
  lines.forEach((l, i) => ctx.fillText(l, W / 2, top + lh * (i + 0.8)))

  // Source.
  const y = top + blockH + 120
  ctx.fillStyle = GOLD
  ctx.fillRect(W / 2 - 28, y - 56, 56, 2)
  ctx.fillStyle = IVORY
  ctx.font = `500 44px ${SERIF}`
  ctx.fillText(book, W / 2, y + 10)
  ctx.fillStyle = MUTED
  ctx.font = `400 34px ${SANS}`
  ctx.fillText(author, W / 2, y + 66)

  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/png'))
  return blob
}

/** Share through the phone's own share sheet; where that is missing, save the picture instead. */
export async function shareCard(file: File) {
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean }
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file] })
      return 'shared'
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled'
    }
  }
  const a = document.createElement('a')
  a.href = URL.createObjectURL(file)
  a.download = file.name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 4000)
  return 'saved'
}
