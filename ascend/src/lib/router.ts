import { useSyncExternalStore } from 'react'

export type Route =
  | { name: 'home' }
  | { name: 'explore' }
  | { name: 'category'; id: string }
  | { name: 'library' }
  | { name: 'growth' }
  | { name: 'progress' }
  | { name: 'book'; id: string }
  | { name: 'path'; id: string }
  | { name: 'settings' }
  | { name: 'voices' }
  | { name: 'read'; id: string }
  | { name: 'freedom' }
  | { name: 'breathe'; id: string }
  | { name: 'notes'; tab?: string }
  | { name: 'quiz'; id: string; lesson?: string }
  | { name: 'ask'; id: string }
  | { name: 'checkin' }
  | { name: 'situation'; id?: string }
  | { name: 'coach'; session?: string }
  | { name: 'mastery'; sub?: string }
  | { name: 'pause'; app: string }
  | { name: 'more' }
  | { name: 'morning' }
  | { name: 'tomorrow' }
  | { name: 'hub' }
  | { name: 'texts' }
  | { name: 'evening' }
  | { name: 'body' }
  | { name: 'wealth' }
  | { name: 'history' }
  | { name: 'journey' }
  | { name: 'streak' }

export function parse(hash: string): Route {
  const parts = hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decodeURIComponent)
  switch (parts[0]) {
    case 'explore':
      return parts[1] ? { name: 'category', id: parts[1] } : { name: 'explore' }
    case 'library':
      return { name: 'library' }
    case 'growth':
      return { name: 'growth' }
    case 'progress':
      return { name: 'progress' }
    case 'book':
      return { name: 'book', id: parts[1] ?? '' }
    case 'path':
      return { name: 'path', id: parts[1] ?? '' }
    case 'settings':
      return { name: 'settings' }
    case 'voices':
      return { name: 'voices' }
    case 'read':
      return { name: 'read', id: parts[1] ?? '' }
    case 'freedom':
      return { name: 'freedom' }
    case 'checkin':
      return { name: 'checkin' }
    case 'coach':
      return { name: 'coach', session: parts[1] }
    case 'mastery':
      return { name: 'mastery', sub: parts[1] }
    case 'more':
      return { name: 'more' }
    case 'morning':
      return { name: 'morning' }
    case 'tomorrow':
      return { name: 'tomorrow' }
    case 'hub':
      return { name: 'hub' }
    case 'texts':
      return { name: 'texts' }
    case 'evening':
      return { name: 'evening' }
    case 'body':
      return { name: 'body' }
    case 'wealth':
      return { name: 'wealth' }
    case 'history':
      return { name: 'history' }
    case 'journey':
      return { name: 'journey' }
    case 'streak':
      return { name: 'streak' }
    case 'pause':
      return { name: 'pause', app: parts[1] ?? 'instagram' }
    case 'situation':
      return { name: 'situation', id: parts[1] }
    case 'breathe':
      return { name: 'breathe', id: parts[1] ?? '' }
    case 'notes':
      return { name: 'notes', tab: parts[1] }
    case 'quiz':
      return { name: 'quiz', id: parts[1] ?? '', lesson: parts[2] }
    case 'ask':
      return { name: 'ask', id: parts[1] ?? '' }
    default:
      return { name: 'home' }
  }
}

const subscribe = (f: () => void) => {
  window.addEventListener('hashchange', f)
  return () => window.removeEventListener('hashchange', f)
}

export const useHash = () => useSyncExternalStore(subscribe, () => location.hash || '#/')
/** Cinematic screen changes where the browser can do them (Safari 18, Chrome): the old screen settles back, the new one rises. */
const withTransition = (go: () => void) => {
  const d = document as Document & { startViewTransition?: (cb: () => Promise<void> | void) => unknown }
  const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  if (!d.startViewTransition || still || document.visibilityState !== 'visible') return go()
  if (busy) return go()
  busy = true
  type VT = { ready?: Promise<void>; finished?: Promise<void>; updateCallbackDone?: Promise<void> }
  const vt = d.startViewTransition(
    () =>
      new Promise<void>((r) => {
        go()
        // The new screen paints within two frames; never hold the transition longer than a beat.
        requestAnimationFrame(() => requestAnimationFrame(() => r()))
        setTimeout(r, 120)
      }),
  ) as VT
  const done = () => ((busy = false), delete document.documentElement.dataset.dir)
  vt.ready?.catch(() => {})
  vt.updateCallbackDone?.catch(() => {})
  vt.finished ? vt.finished.then(done, done) : done()
}
let busy = false
export const navigate = (path: string) => {
  const next = '#' + path
  if (location.hash !== next) withTransition(() => (location.hash = next))
  else window.dispatchEvent(new HashChangeEvent('hashchange'))
}
export const back = (fallback = '/') => (history.length > 1 ? history.back() : navigate(fallback))

/** Tab a route belongs to: home, today, library, coach, progress. Every other world is reached from the side menu and marks no tab. */
export const tabOf = (r: Route): string =>
  r.name === 'home' || r.name === 'hub'
    ? 'journey'
    : r.name === 'mastery' || ['morning', 'evening', 'tomorrow', 'texts', 'pause', 'body', 'breathe', 'freedom'].includes(r.name)
      ? 'discipline'
      : ['explore', 'category', 'library', 'book', 'read', 'quiz', 'ask', 'journey'].includes(r.name)
        ? 'library'
        : ['progress', 'growth', 'history', 'streak'].includes(r.name)
          ? 'achievements'
          : ['settings', 'voices'].includes(r.name)
            ? 'me'
            : 'none'
