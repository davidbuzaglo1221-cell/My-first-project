/**
 * Notifications from the app itself (Web Push). The device subscribes with the app's public key and hands the
 * subscription to the daily sender through a relay topic; the sender (a GitHub Actions job) decides what to say
 * and when. On iPhone this works once the app is installed from Safari (Share → Add to Home Screen), iOS 16.4+.
 */
import { store } from './store'

/** Relay topic the sender reads subscriptions from. Subscriptions alone cannot send: only the sender's key can. */
export const RELAY = 'https://ntfy.sh/hamasa-b6yabftyvx7gkkn2chriyk'

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const isStandalone = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
export const isIOS = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent)

const b64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export type PushResult = 'on' | 'denied' | 'install' | 'unsupported' | 'error'

/** Ask permission, subscribe, and register with the sender. Must run from a tap. */
export async function enablePush(hours: number[] = [9, 21]): Promise<PushResult> {
  if (isIOS() && !isStandalone()) return 'install'
  if (!pushSupported()) return 'unsupported'
  try {
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') return 'denied'
    const key = await fetch('push/vapid.json', { cache: 'no-store' }).then((r) => r.json() as Promise<{ publicKey: string }>)
    const reg = await navigator.serviceWorker.ready
    const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key.publicKey) }))
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jerusalem'
    await fetch(RELAY, { method: 'POST', body: JSON.stringify({ sub: sub.toJSON(), hours, tz, v: 1 }) })
    store.set((x) => ({ push: { on: true, hours, checks: x.push?.checks } }), { immediate: true })
    last = '' // send the reminder list again now that notifications are on
    reg.showNotification('המסע שלי', { body: 'מעולה. מעכשיו אשלח לך כל יום משהו קטן: מצב, שאלה, או רעיון.', icon: 'icon-192.png', badge: 'icon-192.png', tag: 'welcome' })
    return 'on'
  } catch {
    return 'error'
  }
}

/* ---------- personal reminders: the user's own tasks, at the time they chose ---------- */
export interface Reminder {
  id: string
  at: number // epoch ms
  time?: string // HH:MM, for the title
  title?: string
  url?: string
  text: string
}
const enc64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b instanceof Uint8Array ? b : new Uint8Array(b))))

/**
 * Encrypts the list to the sender's reminders key (ECDH P-256 + AES-GCM), so the task text never travels in the
 * clear through the relay. Only the sender can read it.
 */
export async function sealReminders(list: Reminder[], serverPubB64: string) {
  const serverPub = await crypto.subtle.importKey('raw', Uint8Array.from(atob(serverPubB64), (c) => c.charCodeAt(0)), { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const eph = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveKey'])
  const key = await crypto.subtle.deriveKey({ name: 'ECDH', public: serverPub }, eph.privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt'])
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(JSON.stringify(list)))
  return { epk: enc64(await crypto.subtle.exportKey('raw', eph.publicKey)), iv: enc64(iv), ct: enc64(ct) }
}

let last = ''
let timer: ReturnType<typeof setTimeout> | undefined
/** Sends the current reminder list to the sender (debounced, only when it changed and notifications are on). */
export function syncReminders(list: Reminder[]) {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    try {
      if (!pushSupported() || Notification.permission !== 'granted' || !store.get().push?.on) return
      const sig = JSON.stringify(list)
      if (sig === last) return
      const reg = await navigator.serviceWorker.ready
      const sub = await reg.pushManager.getSubscription()
      if (!sub) return
      const { publicKey } = await fetch('push/remind.json', { cache: 'no-store' }).then((r) => r.json() as Promise<{ publicKey: string }>)
      const sealed = await sealReminders(list, publicKey)
      await fetch(RELAY, { method: 'POST', body: JSON.stringify({ rem: 1, ep: sub.endpoint, ...sealed }) })
      last = sig
    } catch {
      /* offline or not set up yet: the next change or the next open tries again */
    }
  }, 1500)
}
