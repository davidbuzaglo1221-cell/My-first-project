import { useSyncExternalStore } from 'react'
import { bookById } from '../content'
import { trackFor } from '../engine/player'
import { store } from './store'

/**
 * Listening without a network: a book's chapters are saved on the device (Cache Storage), and the player
 * plays the saved copy whenever one exists, online or not. Chapters of a book often share one file, so a
 * book is saved as its set of distinct files. The device is asked to keep them (persistent storage), so the
 * browser does not clear them to free space.
 */
export const AUDIO_CACHE = 'hamasa-audio'
const abs = (src: string) => new URL(src, location.href).href

/** The audio files a book needs: every chapter plus "the book in a minute". */
export function bookFiles(bookId: string) {
  const b = bookById[bookId]
  if (!b) return []
  const ids = [...b.lessons.map((l) => l.id), `${bookId}-quick`]
  const map = new Map<string, string[]>()
  for (const id of ids) {
    const src = trackFor(id)?.src
    if (!src || src.startsWith('blob:') || src.startsWith('data:')) continue
    map.set(src, [...(map.get(src) ?? []), id])
  }
  return [...map].map(([src, chapters]) => ({ src, chapters }))
}

/** Whether every file of the book is saved on the device. */
export function bookSaved(bookId: string, offline = store.get().offline ?? {}) {
  const files = bookFiles(bookId)
  return files.length > 0 && files.every((f) => f.chapters.every((c) => offline[c] === f.src))
}

/* Download progress per book, outside the stored state (it is only for the screen). */
const progress = new Map<string, number>()
const subs = new Set<() => void>()
const emit = () => subs.forEach((f) => f())
const subscribe = (f: () => void) => (subs.add(f), () => void subs.delete(f))
/** Download progress of a book (0..1) while it downloads, otherwise undefined. */
export function useDownload(bookId: string) {
  const v = useSyncExternalStore(subscribe, () => progress.get(bookId) ?? -1)
  return v < 0 ? undefined : v
}

export async function downloadBook(bookId: string) {
  if (!('caches' in window) || progress.has(bookId)) return false
  const files = bookFiles(bookId)
  if (!files.length) return false
  try {
    await navigator.storage?.persist?.()
  } catch {}
  progress.set(bookId, 0)
  emit()
  const cache = await caches.open(AUDIO_CACHE)
  let done = 0
  try {
    for (const f of files) {
      if (!(await cache.match(abs(f.src)))) {
        const r = await fetch(abs(f.src), { cache: 'no-store' })
        if (!r.ok) throw new Error(String(r.status))
        await cache.put(abs(f.src), r)
      }
      done++
      progress.set(bookId, done / files.length)
      store.set((s) => ({ offline: { ...s.offline, ...Object.fromEntries(f.chapters.map((c) => [c, f.src])) } }), { immediate: true })
      emit()
    }
    return true
  } catch {
    return false
  } finally {
    progress.delete(bookId)
    emit()
  }
}

export async function removeBook(bookId: string) {
  const files = bookFiles(bookId)
  const ids = new Set(files.flatMap((f) => f.chapters))
  const still = Object.entries(store.get().offline ?? {}).filter(([id]) => !ids.has(id))
  const keep = new Set(still.map(([, src]) => src))
  try {
    const cache = await caches.open(AUDIO_CACHE)
    for (const f of files) if (!keep.has(f.src)) await cache.delete(abs(f.src))
  } catch {}
  store.set({ offline: Object.fromEntries(still) }, { immediate: true })
}

/** Space the saved chapters take on the device, in megabytes. */
export async function savedMegabytes() {
  try {
    const cache = await caches.open(AUDIO_CACHE)
    let bytes = 0
    for (const req of await cache.keys()) {
      const r = await cache.match(req)
      bytes += Number(r?.headers.get('content-length')) || (await r?.clone().blob())?.size || 0
    }
    return Math.round(bytes / 1048576)
  } catch {
    return 0
  }
}

/** A playable address for a chapter file: the saved copy when there is one, else the network. */
export const isSavedSrc = (src: string) => 'caches' in window && Object.values(store.get().offline ?? {}).includes(src)
const urls = new Map<string, string>()
export async function playableSrc(src: string) {
  if (!isSavedSrc(src)) return src
  if (urls.has(src)) return urls.get(src)!
  try {
    const hit = await (await caches.open(AUDIO_CACHE)).match(abs(src))
    if (hit) {
      const u = URL.createObjectURL(await hit.blob())
      urls.set(src, u)
      return u
    }
  } catch {}
  return src
}
