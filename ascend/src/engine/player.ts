import { useSyncExternalStore } from 'react'
import { BASE_CPS, bookById, lessonIndex, spokenIdeas, spokenScript } from '../content'
import audioManifest from '../content/audioManifest.json'
import { getFile } from '../lib/idb'
import { isSavedSrc, playableSrc } from '../lib/offline'
import { calmLines, meditationById } from '../content/calm'
import { completeProgramDay } from '../lib/store'
import { addCalm, addListening, completeLesson, setLessonPosition, store } from '../lib/store'
import { asSpoken, offsets, toSegments } from './sentences'
import { pickVoice, speechSupported } from './voices'

export type TrackKind = 'lesson' | 'quick' | 'file' | 'calm'

/** Studio narration rendered ahead of time: duration and the start time of every sentence. */
/** f/o: the chapter lives inside one file per book (f), starting at o seconds. */
type Narration = Record<string, { d: number; s: number[]; f?: string; o?: number }>
const byVoice = audioManifest as Record<string, Narration>
/** The narrators, a woman and a man. Charon and Kore (Gemini 3.1, 14.12.2026) replace Avri and Hila book by book: once
 *  either has a recorded book they are the two choices, and a chapter not yet recorded in them plays in the old voice of
 *  the same gender. The default is the woman's voice. */
export const DEFAULT_VOICE = 'hila'
/** Earlier narrators map to the narrator that replaced them (same gender). */
const RENAMED: Record<string, string> = { danit: 'hila', maya: 'hila', duo: 'hila', itamar: 'avri', yoav: 'avri', yonatan: 'avri', eitan: 'avri', sara: 'hila' }
const FEMALE = ['kore', 'hila']
const MALE = ['charon', 'avri']
/** The two narrators the listener picks: Kore and Charon. Until a chapter is recorded in them it plays in Hila or Avri. */
export const activeVoices = () => ['kore', 'charon']
/** The narrator the listener chose, as one of the active pair (a choice of Hila means the woman's voice). */
export const currentVoice = () => {
  const raw = store.get().narrator
  const v = raw ? (RENAMED[raw] ?? raw) : DEFAULT_VOICE
  return activeVoices()[MALE.includes(v) ? 1 : 0]
}
/** The chosen voice when this chapter is recorded in it, then the other new (Gemini) voice, then the older voices,
 *  then anyone who recorded it: a chapter recorded in a new voice never plays in an old one. */
const voiceFor = (id: string) => {
  const v = currentVoice()
  const order = MALE.includes(v) ? ['charon', 'kore', 'avri', 'hila'] : ['kore', 'charon', 'hila', 'avri']
  return order.find((k) => byVoice[k]?.[id]) ?? Object.keys(byVoice).find((k) => k !== 'calm' && byVoice[k][id])
}
/** How much of the library is recorded in a voice (0..1). */
export const voiceCoverage = (v: string) => Object.keys(byVoice[v] ?? {}).length / Math.max(1, Object.keys(lessonIndex).length)
const narrationFor = (id: string) => {
  if (id.startsWith('calm:')) return byVoice.calm?.[id.slice(5)]
  const v = voiceFor(id)
  return v ? byVoice[v][id] : undefined
}
/** Books are AAC in MP4 (.m4a): sample-exact seeking in Safari. Long MP3 files made iPhone Safari land seconds away from
 *  the requested point, so the captions ran ahead of or behind the voice after a drag (04.12.2026). */
const BOOK_EXT = 'm4a'
const narrationSrc = (id: string) => (id.startsWith('calm:') ? `audio/calm/${id.slice(5)}.mp3` : `audio/${voiceFor(id)}/${narrationFor(id)?.f ?? id}.${BOOK_EXT}`)
export const hasNarration = (id: string) => !!narrationFor(id)

export interface Track {
  id: string
  kind: TrackKind
  title: string
  subtitle: string
  author: string
  bookId?: string
  script?: string
  src?: string
}

export type Mode = 'voice' | 'file' | 'captions'
export type Status = 'idle' | 'loading' | 'playing' | 'paused' | 'ended'

export interface Snapshot {
  track?: Track
  status: Status
  position: number
  duration: number
  rate: number
  mode: Mode
  segment: number
  segments: string[]
  /** The word being said inside the current sentence (-1 before its first word or when unknown). */
  word: number
  /** How many words the timings know in the current sentence (0 = no word timings). */
  wordCount: number
  sleepAt?: number
  sleepEndOfTrack?: boolean
  notice?: string
  endedId?: string
  /** A chapter just ended and the next one starts by itself at `at` (ms), unless you stop it or recall first. */
  upNext?: { id: string; at: number; from: string }
}

/* ---------- track resolution ---------- */

export function trackFor(id: string): Track | undefined {
  if (id.startsWith('file:')) {
    const meta = store.get().files.find((f) => `file:${f.id}` === id)
    if (!meta) return
    return { id, kind: 'file', title: meta.title, subtitle: 'האודיו שלי', author: meta.author }
  }
  if (id.startsWith('calm:')) {
    const m = meditationById[id.slice(5)]
    if (!m) return
    const program = m.kind === 'program'
    return { id, kind: 'calm', title: m.title, subtitle: program ? m.sub : 'מהישרדות לחופש', author: program ? '30 יום מהישרדות לחופש' : 'מדיטציה מודרכת', script: calmLines(m).join('\n'), src: narrationFor(id) ? narrationSrc(id) : undefined }
  }
  if (id.endsWith('-quick')) {
    const book = bookById[id.slice(0, -6)]
    if (!book) return
    const script = [
      `${book.title}, מאת ${book.author}. ${book.tagline}`,
      ...book.ideas.map((i) => `${i.title}. ${i.body}`),
      'זה הסיכום בדקה. כשיהיה לך זמן, הספר המלא מחכה לך כאן, פרק אחר פרק.',
    ].join('\n')
    return { id, kind: 'quick', title: 'הספר בדקה', subtitle: book.title, author: book.author, bookId: book.id, script, src: narrationFor(id) ? narrationSrc(id) : undefined }
  }
  const ref = lessonIndex[id]
  if (!ref) return
  return {
    id,
    kind: 'lesson',
    title: ref.lesson.title,
    subtitle: ref.book.title,
    author: ref.book.author,
    bookId: ref.book.id,
    script: spokenScript(ref.lesson),
    src: ref.lesson.audioUrl ?? (narrationFor(id) ? narrationSrc(id) : undefined),
  }
}

/* ---------- state ---------- */

let snap: Snapshot = { status: 'idle', position: 0, duration: 0, rate: store.get().settings.rate, mode: 'voice', segment: 0, segments: [], word: -1, wordCount: 0 }
const subs = new Set<() => void>()
const emit = (patch: Partial<Snapshot>) => {
  snap = { ...snap, ...patch }
  subs.forEach((f) => f())
}
export const player = {
  get: () => snap,
  subscribe: (f: () => void) => {
    subs.add(f)
    return () => subs.delete(f)
  },
}
export const usePlayer = () => useSyncExternalStore(player.subscribe, player.get, player.get)

/* ---------- voice timing ---------- */

let starts: number[] = []
let totalChars = 0
let cps = store.get().cps ?? BASE_CPS
const segStart = (i: number) => (starts[i] ?? totalChars) / cps
const segDur = (i: number) => ((starts[i + 1] ?? totalChars) - (starts[i] ?? 0)) / cps

let gen = 0
let segBeganAt = 0
let segBaseChars = 0
let started = false
let lastTick = 0
let lastSave = 0
let ticker: ReturnType<typeof setInterval> | undefined
let audio: HTMLAudioElement | undefined
let keepAlive: HTMLAudioElement | undefined
let objectUrl: string | undefined
let fileTimes: number[] = []
/** Start of every word, per sentence, relative to the sentence start (from the voice service's word boundaries). */
let fileWords: number[][] = []
const wordFiles = new Map<string, Promise<Record<string, { w?: number[][] }> | undefined>>()
/** Word timings live beside each book's audio (audio/<voice>/<book>.json) and load only when that book plays. */
function loadWords(id: string, src: string) {
  const url = src.replace(/\.(mp3|m4a)($|\?)/, '.json$2')
  if (!url.endsWith('.json') || url.startsWith('blob:')) return
  if (!wordFiles.has(url))
    wordFiles.set(url, fetch(url).then((r) => (r.ok ? r.json() : undefined)).then((j) => j?.tracks).catch(() => undefined))
  wordFiles.get(url)!.then((tracks) => {
    const w = tracks?.[id]?.w
    if (snap.track?.id !== id || !w || w.length !== fileTimes.length) return
    fileWords = w
    const { segment, word, wordCount } = fileWordAt(filePos())
    emit({ segment, word, wordCount })
  })
}
/** The sentence and the word being said at time t. */
export const captionAt = (t: number) => fileWordAt(t)
function fileWordAt(t: number) {
  const segment = fileSegmentAt(t)
  const ws = fileWords[segment]
  if (!ws || !ws.length) return { segment, word: -1, wordCount: 0 }
  const rel = t - (fileTimes[segment] ?? 0)
  let word = -1
  while (word + 1 < ws.length && ws[word + 1] <= rel + 0.04) word++
  return { segment, word, wordCount: ws.length }
}
/** Where the current chapter starts inside its book file, and whether its length comes from the manifest. */
let base = 0
let fixedDur = false
// While the voice is sounding the screen always shows where the voice really is; the asked-for spot only while silent.
const filePos = () => (audio ? Math.max(0, pendingSeek != null && (audio.paused || audio.readyState < 3) ? pendingSeek : audio.currentTime - base) : 0)
/** Where the voice has to be, until the audio has really moved there while sounding. iPhone Safari can drop a jump made
 *  before the sound starts, or report the new time while the voice carries on from the file start, so the jump is made
 *  again when playback starts; it counts as done once the voice is sounding there (17.12.2026). */
let pendingSeek: number | null = null
let seekTries = 0
function applySeek(force = false) {
  const a = audio
  if (!a || pendingSeek == null || a.readyState < 1) return
  const want = base + pendingSeek
  if (!a.paused && a.readyState >= 3 && Math.abs(a.currentTime - want) <= 0.5) return void (pendingSeek = null)
  if (!force && Math.abs(a.currentTime - want) <= 0.3) return
  // shortcut: gives up after 4 retries so a file that cannot seek still plays, with the screen following the voice
  if (!force && ++seekTries > 4) return void (pendingSeek = null)
  a.currentTime = want
}
function moveAudio(t: number) {
  ensureAudio()
  pendingSeek = t
  seekTries = 0
  applySeek(true)
}
const SILENCE = 'data:audio/wav;base64,UklGRmQGAABXQVZFZm10IBAAAAABAAEAQB8AAIA+AAACABAAZGF0YUAGAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA'

function ensureAudio() {
  if (!audio) {
    audio = new Audio()
    audio.preload = 'auto'
    audio.addEventListener('loadedmetadata', () => {
      applySeek(true)
      if (!fixedDur) emit({ duration: audio!.duration || snap.duration })
    })
    // once, as the sound starts: iPhone can drop a jump made while silent
    audio.addEventListener('playing', () => pendingSeek != null && Math.abs(audio!.currentTime - base - pendingSeek) > 0.5 && applySeek(true))
    for (const ev of ['loadeddata', 'canplay', 'timeupdate', 'seeked']) audio.addEventListener(ev, () => applySeek())
    audio.addEventListener('ended', () => finish())
    audio.addEventListener('error', () => snap.mode === 'file' && emit({ status: 'paused', notice: 'לא הצלחנו לנגן את קובץ האודיו.' }))
  }
  return audio
}

function startKeepAlive() {
  if (typeof navigator === 'undefined' || !navigator.maxTouchPoints) return
  if (!keepAlive) {
    keepAlive = new Audio(SILENCE)
    keepAlive.loop = true
  }
  keepAlive.play().catch(() => {})
}
const stopKeepAlive = () => keepAlive?.pause()

function voicePosition() {
  if (snap.status !== 'playing') return snap.position
  const i = snap.segment
  const elapsed = started ? ((performance.now() - segBeganAt) / 1000) * snap.rate : 0
  return Math.min(segStart(i) + segBaseChars / cps + elapsed, segStart(i) + segDur(i))
}

function speakSegment(i: number) {
  const my = ++gen
  started = false
  segBaseChars = 0
  emit({ segment: i, position: segStart(i) })

  if (snap.mode === 'captions') {
    segBeganAt = performance.now()
    started = true
    return
  }

  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(snap.segments[i])
  u.lang = 'he-IL'
  const v = pickVoice(store.get().settings.voiceURI)
  if (v) u.voice = v
  u.rate = snap.rate
  u.onstart = () => {
    if (my !== gen) return
    started = true
    segBeganAt = performance.now()
  }
  u.onboundary = (e) => {
    if (my !== gen || !e.charIndex) return
    segBaseChars = e.charIndex
    segBeganAt = performance.now()
    started = true
  }
  u.onend = () => {
    if (my !== gen) return
    if (started) {
      const real = (performance.now() - segBeganAt) / 1000 + segBaseChars / cps / snap.rate
      const chars = snap.segments[i].length
      if (real > 1.2) {
        const measured = chars / (real * snap.rate)
        if (measured > 7 && measured < 28) {
          cps = cps * 0.8 + measured * 0.2
          store.set({ cps })
        }
      }
    }
    next(i)
  }
  u.onerror = (e) => {
    if (my !== gen || e.error === 'interrupted' || e.error === 'canceled') return
    next(i)
  }
  // A tiny delay after cancel() keeps Chrome and Safari from dropping the utterance.
  setTimeout(() => my === gen && speechSynthesis.speak(u), 30)
  segBeganAt = performance.now()
}

function next(i: number) {
  if (i + 1 >= snap.segments.length) finish()
  else speakSegment(i + 1)
}

/** The sentence being said at time t: it lights up the moment its first sound plays. */
function fileSegmentAt(t: number) {
  if (!fileTimes.length) return snap.segment
  let i = 0
  while (i + 1 < fileTimes.length && fileTimes[i + 1] <= t + 0.03) i++
  return i
}
let captionRaf = 0
function captionLoop() {
  cancelAnimationFrame(captionRaf)
  const step = () => {
    if (snap.status !== 'playing' || snap.mode !== 'file' || !audio) return
    const { segment, word, wordCount } = fileWordAt(filePos())
    if (segment !== snap.segment || word !== snap.word || wordCount !== snap.wordCount) emit({ segment, word, wordCount })
    captionRaf = requestAnimationFrame(step)
  }
  captionRaf = requestAnimationFrame(step)
}

function tick() {
  const now = performance.now()
  const dt = Math.min(2, (now - lastTick) / 1000)
  lastTick = now
  if (snap.status !== 'playing') return

  let position = snap.position
  if (snap.mode === 'file' && audio) {
    position = filePos()
    if (fixedDur && snap.duration && position >= snap.duration - 0.05) {
      audio.pause()
      return finish()
    }
    if (fileTimes.length) {
      const { segment, word, wordCount } = fileWordAt(position)
      if (segment !== snap.segment || word !== snap.word) emit({ segment, word, wordCount })
      if (!captionRaf || document.hidden) captionLoop()
    }
  } else {
    position = voicePosition()
    const i = snap.segment
    const real = (now - segBeganAt) / 1000
    if (snap.mode === 'captions' && position >= segStart(i) + segDur(i) - 0.02) return next(i)
    // Watchdog: an engine that never starts or never ends.
    if (snap.mode === 'voice' && !started && real > 4 && i === 0 && snap.position < 1) {
      emit({ mode: 'captions', notice: 'הקול במכשיר לא הגיב, ולכן ההאזנה מוצגת ככתוביות. אפשר לבחור קול בהגדרות.' })
      speechSynthesis.cancel()
      return speakSegment(i)
    }
    if (snap.mode === 'voice' && real > (segDur(i) / snap.rate) * 2.5 + 5) return next(i)
  }

  emit({ position })
  if (dt > 0) addListening(dt)
  if (snap.sleepAt && Date.now() >= snap.sleepAt) {
    pause()
    emit({ sleepAt: undefined, notice: 'טיימר השינה עצר את ההאזנה.' })
  }
  if (now - lastSave > 5000) {
    lastSave = now
    persistPosition()
  }
  updatePositionState()
}

function persistPosition() {
  const t = snap.track
  if (!t || t.kind === 'quick' || t.kind === 'calm') return
  setLessonPosition(t.id, snap.position, snap.duration)
}

function startTicker() {
  lastTick = performance.now()
  captionRaf = 0
  clearInterval(ticker)
  ticker = setInterval(tick, 250)
}

/* ---------- public controls ---------- */

export async function load(id: string, opts: { autoplay?: boolean; from?: number } = {}) {
  const track = trackFor(id)
  if (!track) return
  clearTimeout(upNextT)
  if (snap.upNext) emit({ upNext: undefined })
  stopInternal()
  const saved = store.get().progress[id]
  const from = opts.from ?? (saved && !saved.done ? saved.pos : 0)
  const rate = store.get().settings.rate

  if (track.kind === 'file' || track.src) {
    let src = track.src
    if (track.kind === 'file') {
      const blob = await getFile(id.slice(5))
      if (!blob) return emit({ notice: 'הקובץ לא נמצא במכשיר.' })
      if (objectUrl) URL.revokeObjectURL(objectUrl)
      objectUrl = URL.createObjectURL(blob)
      src = objectUrl
    }
    const a = ensureAudio()
    const n0 = track.kind === 'file' ? undefined : narrationFor(id)
    base = n0?.o ?? 0
    fixedDur = !!n0
    // Chapters of the same book share one file: switching chapters only moves the playhead.
    // A chapter saved on the device plays from there (only then is there anything to wait for).
    // The saved copy only without a network: iPhone Safari cannot reliably jump inside a saved (blob) file.
    if (track.kind !== 'file' && !navigator.onLine && isSavedSrc(src!)) src = await playableSrc(src!)
    if (new URL(src!, location.href).href !== a.src) a.src = src!
    a.playbackRate = rate
    ;(a as HTMLAudioElement & { preservesPitch?: boolean }).preservesPitch = true
    const n = narrationFor(id)
    const segments = n && track.script ? (track.kind === 'calm' ? track.script.split('\n') : toSegments(track.script).map(asSpoken)) : []
    fileTimes = n && segments.length === n.s.length ? n.s : []
    fileWords = []
    if (fileTimes.length && track.kind !== 'file' && track.kind !== 'calm') loadWords(id, narrationSrc(id))
    emit({
      track,
      mode: 'file',
      segments: fileTimes.length ? segments : [],
      // a chapter resumed halfway shows the sentence it resumes on, not the first one
      ...(fileTimes.length ? fileWordAt(from) : { segment: 0, word: -1, wordCount: 0 }),
      status: 'paused',
      position: from,
      duration: n?.d ?? saved?.dur ?? 0,
      rate,
      notice: undefined,
      endedId: undefined,
    })
    // a chapter that was listened to the end starts over
    moveAudio(n && from >= n.d - 1 ? 0 : from)
  } else {
    const segments = toSegments(track.script ?? '')
    const o = offsets(segments)
    starts = o.starts
    totalChars = o.total
    // The device's speech engine sounds robotic, so it is never used: unrecorded lessons show guided captions only.
    const hasVoice = false
    const duration = totalChars / cps
    let segment = 0
    while (segment + 1 < segments.length && segStart(segment + 1) <= from) segment++
    emit({
      track,
      mode: hasVoice ? 'voice' : 'captions',
      segments,
      segment,
      status: 'paused',
      position: from > 0 ? segStart(segment) : 0,
      duration,
      rate,
      notice: hasVoice ? undefined : 'השיעור הזה עוד בהקלטה באולפן. בינתיים הוא מוצג ככתוביות מתוזמנות.',
      endedId: undefined,
    })
  }
  if (track.kind !== 'quick' && track.kind !== 'calm') store.set({ lastTrack: id })
  setMediaSession(track)
  if (opts.autoplay) play()
}

export function play() {
  if (!snap.track) {
    const last = store.get().lastTrack
    if (last) load(last, { autoplay: true })
    return
  }
  if (snap.status === 'ended') return cancelUpNext(), seek(0, true)
  emit({ status: 'playing', endedId: undefined })
  startTicker()
  if (snap.mode === 'file') {
    ensureAudio()
      .play()
      .catch(() => emit({ status: 'paused', notice: 'הדפדפן חסם ניגון אוטומטי. לחץ שוב על הפעלה.' }))
  } else {
    if (snap.mode === 'voice') startKeepAlive()
    speakSegment(snap.segment)
  }
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing'
}

export function pause() {
  if (snap.status !== 'playing') return
  const position = snap.mode === 'file' ? (audio ? filePos() : snap.position) : voicePosition()
  gen++
  if (snap.mode === 'file') audio?.pause()
  else if (speechSupported()) speechSynthesis.cancel()
  stopKeepAlive()
  clearInterval(ticker)
  emit({ status: 'paused', position: snap.mode === 'file' ? position : segStart(snap.segment) })
  persistPosition()
  store.flush()
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'
}

export const toggle = () => (snap.status === 'playing' ? pause() : play())

export function seek(t: number, andPlay = snap.status === 'playing') {
  const target = Math.max(0, Math.min(t, snap.duration || 0))
  if (snap.mode === 'file') {
    moveAudio(target)
    emit({ position: target, ...fileWordAt(target), status: andPlay ? 'playing' : snap.status === 'ended' ? 'paused' : snap.status })
    if (andPlay && audio?.paused) play()
    persistPosition()
    return
  }
  let i = 0
  while (i + 1 < snap.segments.length && segStart(i + 1) <= target + 0.05) i++
  gen++
  if (speechSupported()) speechSynthesis.cancel()
  emit({ segment: i, position: segStart(i), status: snap.status === 'ended' ? 'paused' : snap.status })
  if (andPlay) {
    emit({ status: 'playing' })
    startTicker()
    speakSegment(i)
  }
  persistPosition()
}

export const skip = (delta: number) => {
  // In narrated mode a small backward skip should land on the previous sentence, not restart the current one.
  if (snap.mode !== 'file' && delta < 0 && snap.position - segStart(snap.segment) < 2.5) return seek(segStart(Math.max(0, snap.segment - 1)) + 0.01)
  seek(snap.position + delta)
}

export const jumpToSegment = (i: number) => seek((snap.mode === 'file' && fileTimes.length ? fileTimes[i] : segStart(i)) + 0.01, true)

export function setRate(rate: number) {
  store.set((s) => ({ settings: { ...s.settings, rate } }), { immediate: true })
  emit({ rate })
  if (snap.mode === 'file' && audio) audio.playbackRate = rate
  else if (snap.status === 'playing' && snap.mode === 'voice') speakSegment(snap.segment)
}

export function setSleep(minutes: number | 'end' | null) {
  if (minutes === null) emit({ sleepAt: undefined, sleepEndOfTrack: false })
  else if (minutes === 'end') emit({ sleepAt: undefined, sleepEndOfTrack: true })
  else emit({ sleepAt: Date.now() + minutes * 60000, sleepEndOfTrack: false })
}

export const dismissNotice = () => emit({ notice: undefined })

function stopInternal() {
  gen++
  if (speechSupported()) speechSynthesis.cancel()
  audio?.pause()
  stopKeepAlive()
  clearInterval(ticker)
}

const UP_NEXT_MS = 9000
let upNextT: ReturnType<typeof setTimeout> | undefined
/** Start the waiting next chapter now. */
export function playUpNext() {
  const u = snap.upNext
  clearTimeout(upNextT)
  if (u) load(u.id, { autoplay: true, from: 0 })
}
/** Stay on the finished chapter: no automatic next one. */
export function cancelUpNext() {
  clearTimeout(upNextT)
  if (snap.upNext) emit({ upNext: undefined })
}

if (typeof document !== 'undefined')
  document.addEventListener('visibilitychange', () => {
    // Leaving the screen mid-countdown: timers may sleep in the background, so the next chapter starts now.
    if (document.visibilityState === 'hidden' && snap.upNext) playUpNext()
  })

function finish() {
  const t = snap.track
  if (!t || snap.status === 'ended') return
  gen++
  clearInterval(ticker)
  stopKeepAlive()
  emit({ status: 'ended', position: snap.duration, endedId: t.id })
  if (t.kind === 'lesson') completeLesson(t.id, snap.duration)
  if (t.kind === 'calm') {
    addCalm(Math.round(snap.duration / 60))
    if (t.id.startsWith('calm:day-')) completeProgramDay(t.id.slice(5))
  }
  if (t.kind === 'file') setLessonPosition(t.id, 0, snap.duration)
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused'

  const s = store.get()
  if (t.kind === 'lesson' && s.settings.autoContinue && !snap.sleepEndOfTrack) {
    const ref = lessonIndex[t.id]
    const nextLesson = ref?.book.lessons[ref.index + 1]
    if (nextLesson) {
      // Screen off (lock screen, car): keep the book flowing. Screen on: a short "up next" moment with the
      // finished chapter's recall one tap away (the peak of the chapter is its end), then it continues.
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') upNextT = setTimeout(() => load(nextLesson.id, { autoplay: true, from: 0 }), 1600)
      else {
        const at = Date.now() + UP_NEXT_MS
        emit({ upNext: { id: nextLesson.id, at, from: t.id } })
        upNextT = setTimeout(() => playUpNext(), UP_NEXT_MS)
      }
    }
  }
  if (snap.sleepEndOfTrack) emit({ sleepEndOfTrack: false })
}

export function stop() {
  pause()
  emit({ track: undefined, status: 'idle', position: 0, duration: 0, segments: [] })
}

/* ---------- media session (lock screen, headphones, car) ---------- */

let artworkFor: ((t: Track) => Promise<string> | undefined) | undefined
export const registerArtwork = (fn: (t: Track) => Promise<string> | undefined) => (artworkFor = fn)

function setMediaSession(t: Track, art?: string) {
  if (!('mediaSession' in navigator)) return
  if (art === undefined) artworkFor?.(t)?.then((png) => png && snap.track?.id === t.id && setMediaSession(t, png))
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.title,
      artist: `${t.subtitle} · ${t.author}`,
      album: 'המסע שלי',
      artwork: art ? [{ src: art, sizes: '512x512', type: art.endsWith('.jpg') ? 'image/jpeg' : 'image/png' }] : [],
    })
    const skipBy = store.get().settings.skip
    const set = (a: MediaSessionAction, h: MediaSessionActionHandler | null) => {
      try {
        navigator.mediaSession.setActionHandler(a, h)
      } catch {
        /* unsupported action */
      }
    }
    set('play', () => play())
    set('pause', () => pause())
    set('seekbackward', (d) => skip(-(d.seekOffset ?? skipBy)))
    set('seekforward', (d) => skip(d.seekOffset ?? skipBy))
    set('seekto', (d) => d.seekTime != null && seek(d.seekTime))
    set('previoustrack', () => previousChapter())
    set('nexttrack', () => nextChapter())
  } catch {
    /* ignore */
  }
}

function updatePositionState() {
  if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState || !snap.duration) return
  try {
    navigator.mediaSession.setPositionState({ duration: snap.duration, position: Math.min(snap.position, snap.duration), playbackRate: snap.rate })
  } catch {
    /* ignore */
  }
}

/** Test and automation hook. */
if (typeof window !== 'undefined') (window as unknown as { __ascend: unknown }).__ascend = { player, load, play, pause, seek, skip, setRate, store, books: Object.values(bookById), clock: () => filePos(), audio: () => audio }

/** Switch narrator: the current lesson continues from the same point in the new voice. */
export function setNarrator(voice: string) {
  store.set({ narrator: voice }, { immediate: true })
  const t = snap.track
  if (!t || t.kind === 'file') return
  const ratio = snap.duration ? snap.position / snap.duration : 0
  const wasPlaying = snap.status === 'playing'
  const n = narrationFor(t.id)
  load(t.id, { autoplay: wasPlaying, from: n ? ratio * n.d : snap.position })
}

/** For each paragraph the reader shows (text paragraphs, then one per key idea), the narration sentence where it starts
 *  and how many sentences are spoken before its own text (an idea's heading). The reader uses it to light up and follow
 *  the sentence being said, also after seeking forward or back. */
/** The chapter's narrated text paragraphs, to tell whether a page shows exactly that text. */
export const narratedParagraphs = (id: string) => lessonIndex[id]?.lesson.script.split(/\n+/) ?? []
export function paragraphSegments(id: string) {
  const ref = lessonIndex[id]
  if (!ref) return []
  const out: { first: number; skip: number }[] = []
  let seg = 0
  for (const p of ref.lesson.script.split(/\n+/)) (out.push({ first: seg, skip: 0 }), (seg += toSegments(p).length))
  for (const idea of ref.lesson.ideas ?? []) {
    const head = toSegments(`${idea.h}.`).length
    out.push({ first: seg, skip: head })
    seg += head + toSegments(idea.t).length
  }
  return out
}

/** Where a paragraph of a chapter begins in its narration, in seconds (0 when unknown). */
export function paragraphStart(id: string, para: number) {
  const ref = lessonIndex[id]
  const n = narrationFor(id)
  if (!ref || !n) return 0
  // Reader paragraphs: the text, then one per key idea. Narration reads each idea as heading + explanation.
  const text = ref.lesson.script.split(/\n+/)
  const spoken = [...text, ...spokenIdeas(ref.lesson)]
  const at = para < text.length ? para : text.length + 2 * (para - text.length)
  const seg = spoken.slice(0, at).reduce((a, p) => a + toSegments(p).length, 0)
  return n.s[seg] ?? 0
}

/** The chapters around the current one, for next/previous and "up next". */
export function neighbours(id?: string) {
  const ref = id ? lessonIndex[id] : undefined
  if (!ref) return { prev: undefined, next: undefined, upNext: [] as string[] }
  const ls = ref.book.lessons
  return { prev: ls[ref.index - 1]?.id, next: ls[ref.index + 1]?.id, upNext: ls.slice(ref.index + 1).map((l) => l.id) }
}
/** Apple-style previous: restart the chapter, or go to the previous one when already near its start. */
export function previousChapter() {
  const t = snap.track
  if (!t) return
  const { prev } = neighbours(t.id)
  if (snap.position > 4 || !prev) return seek(0, snap.status === 'playing')
  load(prev, { autoplay: true, from: 0 })
}
export function nextChapter() {
  const t = snap.track
  if (!t) return
  const { next: n } = neighbours(t.id)
  if (n) load(n, { autoplay: true, from: 0 })
}
