/**
 * Fireworks sound, synthesized in the browser (no audio files): a rising whistle on launch, a deep thump with a blast
 * of air on the burst, then the crackle of falling sparks. 14.12.2026, David: "a streak with fireworks, with the noise
 * of fireworks". Phones only allow sound after a touch, so the first touch anywhere in the app unlocks it.
 */
type Ctx = BaseAudioContext & { _noise?: AudioBuffer; _out?: AudioNode }

let ctx: Ctx | null = null

function ac(): Ctx | null {
  if (ctx) return ctx
  const C = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!C) return null
  return setup(new C() as Ctx)
}

/** Master chain and a shared noise buffer. Also takes an OfflineAudioContext, to measure the sound in a test render. */
export function setup(c: BaseAudioContext) {
  ctx = c as Ctx
  const comp = ctx.createDynamicsCompressor()
  comp.threshold.value = -16
  comp.ratio.value = 4
  const vol = ctx.createGain()
  vol.gain.value = 0.7
  comp.connect(vol).connect(ctx.destination)
  ctx._out = comp
  const n = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const d = n.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
  ctx._noise = n
  return ctx
}

/** Resume inside a touch: iOS keeps audio locked until then. A silent one-sample buffer finishes the unlock. */
export function unlockAudio() {
  const c = ac()
  if (!c) return
  if (c.state === 'suspended') void (c as AudioContext).resume()
  const s = c.createBufferSource()
  s.buffer = c.createBuffer(1, 1, 22050)
  s.connect(c.destination)
  s.start(0)
}

if (typeof window !== 'undefined') {
  const once = () => {
    if (!ctx || ctx.state !== 'running') unlockAudio()
  }
  window.addEventListener('pointerdown', once, { capture: true, passive: true })
  window.addEventListener('touchend', once, { capture: true, passive: true })
}

const live = (c: Ctx) => c.state === 'running' || (typeof OfflineAudioContext !== 'undefined' && c instanceof OfflineAudioContext)
const quiet = () => typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

function chain(c: Ctx, pan: number) {
  const p = c.createStereoPanner?.()
  if (!p) return c._out!
  p.pan.value = Math.max(-1, Math.min(1, pan))
  p.connect(c._out!)
  return p
}

function noise(c: Ctx, at: number, dur: number, filter: BiquadFilterType, freq: number, peak: number, out: AudioNode, attack = 0.004) {
  const src = c.createBufferSource()
  src.buffer = c._noise!
  const f = c.createBiquadFilter()
  f.type = filter
  f.frequency.value = freq
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(peak, at + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  src.connect(f).connect(g).connect(out)
  src.start(at, Math.random() * 1.5)
  src.stop(at + dur + 0.05)
}

/** The rocket going up: a thin whistle that rises and fades. `delay` in seconds from now; pan -1 (left) to 1 (right). */
export function launch(delay = 0, pan = 0, rise = 0.8) {
  const c = ac()
  if (!c || !live(c) || quiet()) return
  const at = c.currentTime + delay
  const out = chain(c, pan)
  const o = c.createOscillator()
  o.type = 'sine'
  o.frequency.setValueAtTime(700 + Math.random() * 200, at)
  o.frequency.exponentialRampToValueAtTime(2100 + Math.random() * 500, at + rise)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(0.025, at + 0.08)
  g.gain.exponentialRampToValueAtTime(0.0001, at + rise)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + rise + 0.05)
  noise(c, at, rise, 'bandpass', 3200, 0.03, out, 0.05)
}

/** The burst: a low thump, a blast of air, then the crackle of the sparks. size 0.6 to 1.2. */
export function burst(delay = 0, pan = 0, size = 1) {
  const c = ac()
  if (!c || !live(c) || quiet()) return
  const at = c.currentTime + delay
  const out = chain(c, pan)
  const o = c.createOscillator()
  o.frequency.setValueAtTime(120, at)
  o.frequency.exponentialRampToValueAtTime(38, at + 0.4)
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, at)
  g.gain.exponentialRampToValueAtTime(0.55 * size, at + 0.006)
  g.gain.exponentialRampToValueAtTime(0.0001, at + 0.55)
  o.connect(g).connect(out)
  o.start(at)
  o.stop(at + 0.6)
  noise(c, at, 0.9 * size, 'lowpass', 1600, 0.45 * size, out)
  // Crackle: short bright ticks scattered as the sparks fall.
  const n = Math.round(26 * size)
  for (let i = 0; i < n; i++) {
    const t = at + 0.22 + Math.pow(Math.random(), 0.7) * 1.25
    noise(c, t, 0.018 + Math.random() * 0.03, 'highpass', 2600 + Math.random() * 2400, 0.05 + Math.random() * 0.12, out, 0.002)
  }
}
