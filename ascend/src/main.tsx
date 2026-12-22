import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/frank-ruhl-libre/hebrew-400.css'
import '@fontsource/frank-ruhl-libre/hebrew-500.css'
import '@fontsource/frank-ruhl-libre/latin-500.css'
import '@fontsource/assistant/hebrew-400.css'
import '@fontsource/assistant/hebrew-600.css'
import '@fontsource/assistant/hebrew-700.css'
import '@fontsource/assistant/latin-400.css'
import '@fontsource/assistant/latin-600.css'
import './styles.css'
import { App } from './App'
import { Guard } from './ui/Guard'
import { installHaptics } from './lib/haptics'
import { player } from './engine/player'
import { store } from './lib/store'
import { lockFrame } from './lib/frame'

lockFrame()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard>
      <App />
    </Guard>
  </StrictMode>,
)
installHaptics()
// Ask the phone to keep this app's data even when storage runs low (the user's text and progress).
navigator.storage?.persist?.().catch(() => {})
// The app is up: the boot guard in index.html stands down.
requestAnimationFrame(() => ((window as unknown as { __hamasaBooted?: boolean }).__hamasaBooted = true))

if ('serviceWorker' in navigator && import.meta.env.PROD && location.protocol === 'https:' && import.meta.env.MODE !== 'single') {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(() => {}))
  // A home-screen app on iPhone is resumed, not reopened, so it kept running an old version for days after a fix went
  // live (17.12.2026). Opening it, and coming back to it, checks for a newer version and switches to it, unless
  // something is playing. The check always reads the network (the service worker no longer answers it from its cache).
  let lastCheck = 0
  const check = (why: 'open' | 'back') => {
    if (Date.now() - lastCheck < (why === 'open' ? 0 : 30_000)) return
    lastCheck = Date.now()
    navigator.serviceWorker.getRegistration().then((r) => r?.update()).catch(() => {})
    const mine = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]')?.src
    fetch(`./?v=${Date.now()}`, { cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((html) => {
        const live = html.match(/assets\/index-[\w-]+\.js/)?.[0]
        if (!mine || !live || mine.endsWith(live) || player.get().status === 'playing') return
        // one switch per version: never a loop if the page somehow keeps the old file
        if (sessionStorage.getItem('hamasa:to') === live) return
        sessionStorage.setItem('hamasa:to', live)
        store.flush()
        location.reload()
      })
      .catch(() => {})
  }
  window.addEventListener('load', () => setTimeout(() => check('open'), 2500))
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && check('back'))
}

// Records the address this page is served from (once per load), so the home-screen shortcut can open it directly.
;(globalThis as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude
  ?.use('db')
  .then((db) => {
    const d = db as { doc(p: string): { set(v: unknown): Promise<unknown> } } | null
    d?.doc('meta/frame').set({ href: location.href, origin: location.origin, framed: window.top !== window, ua: navigator.userAgent.slice(0, 120), at: Date.now() }).catch(() => {})
  })
  .catch(() => {})
