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
  // live (17.12.2026). Coming back to it checks for a newer version and switches to it, unless something is playing.
  let lastCheck = Date.now()
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible' || Date.now() - lastCheck < 60_000) return
    lastCheck = Date.now()
    const mine = document.querySelector<HTMLScriptElement>('script[type="module"][src*="assets/index-"]')?.src
    fetch('./', { cache: 'no-store' })
      .then((r) => (r.ok ? r.text() : ''))
      .then((html) => {
        const live = html.match(/assets\/index-[\w-]+\.js/)?.[0]
        if (!mine || !live || mine.endsWith(live) || player.get().status === 'playing') return
        store.flush()
        location.reload()
      })
      .catch(() => {})
  })
}

// Records the address this page is served from (once per load), so the home-screen shortcut can open it directly.
;(globalThis as unknown as { claude?: { use(n: string): Promise<unknown> } }).claude
  ?.use('db')
  .then((db) => {
    const d = db as { doc(p: string): { set(v: unknown): Promise<unknown> } } | null
    d?.doc('meta/frame').set({ href: location.href, origin: location.origin, framed: window.top !== window, ua: navigator.userAgent.slice(0, 120), at: Date.now() }).catch(() => {})
  })
  .catch(() => {})
