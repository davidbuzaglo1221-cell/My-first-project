/**
 * Notifications from the app itself (Web Push). The device subscribes with the app's public key and hands the
 * subscription to the daily sender through a relay topic; the sender (a GitHub Actions job) decides what to say
 * and when. On iPhone this works once the app is installed from Safari (Share → Add to Home Screen), iOS 16.4+.
 */
import { store } from './store'

/** Relay topics the sender reads subscriptions from. Subscriptions alone cannot send: only the sender's key can.
 *  22.12.2026: ntfy.sh stopped accepting messages from websites (403), so nobody could switch notifications on. These two
 *  public ntfy servers accept them; the second is used when the first does not answer. send.mjs reads both. */
export const RELAYS = ['https://ntfy.envs.net/hamasa-b6yabftyvx7gkkn2chriyk', 'https://ntfy.hostux.net/hamasa-b6yabftyvx7gkkn2chriyk']

export const pushSupported = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
export const isStandalone = () =>
  typeof window !== 'undefined' && (window.matchMedia?.('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true)
export const isIOS = () => typeof navigator !== 'undefined' && /iPhone|iPad|iPod/.test(navigator.userAgent)

const b64 = (s: string) => {
  const pad = '='.repeat((4 - (s.length % 4)) % 4)
  const raw = atob((s + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

/** Hands something to the sender through the first relay that accepts it. */
async function relay(body: object) {
  for (const url of RELAYS) {
    try {
      if ((await fetch(url, { method: 'POST', body: JSON.stringify(body), signal: AbortSignal.timeout(10000) })).ok) return
    } catch {
      /* the next relay */
    }
  }
  throw new Error('no relay accepted the message')
}

const REG = 'push-registered'
/** Subscribes if needed and registers with the sender: once a day per subscription, or right now after a tap. */
async function register(hours: number[], tapped = false) {
  const reg = await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) {
    const key = await fetch('push/vapid.json', { cache: 'no-store' }).then((r) => r.json() as Promise<{ publicKey: string }>)
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key.publicKey) })
  }
  const sig = `${new Date().toDateString()} ${hours} ${sub.endpoint}`
  if (!tapped && localStorage.getItem(REG) === sig) return
  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Asia/Jerusalem'
  await relay({ sub: sub.toJSON(), hours, tz, v: 1, ...(tapped && { hello: 1 }) })
  localStorage.setItem(REG, sig)
  last = '' // the sender needs the reminder list again
}

/** On every open: the phone can drop a subscription, and the sender can lose one, without anyone noticing. Register again,
 *  and when notifications were blocked in the phone, say so by showing the button again. */
export async function healPush() {
  const p = store.get().push
  if (!p?.on || !pushSupported()) return
  const off = () => store.set((x) => ({ push: { ...x.push!, on: false } }), { immediate: true })
  if (Notification.permission !== 'granted') return off()
  try {
    await register(p.hours)
  } catch (e) {
    if ((e as Error).name === 'NotAllowedError') off() // needs a tap; anything else (offline) tries again on the next open
  }
}

export type PushResult = 'on' | 'denied' | 'install' | 'unsupported' | 'error'

/** Ask permission, subscribe, and register with the sender. Must run from a tap. */
export async function enablePush(hours: number[] = [9, 21]): Promise<PushResult> {
  if (isIOS() && !isStandalone()) return 'install'
  if (!pushSupported()) return 'unsupported'
  try {
    const perm = await Notification.requestPermission()
    if (perm !== 'granted') return 'denied'
    await register(hours, true)
    store.set((x) => ({ push: { on: true, hours, checks: x.push?.checks } }), { immediate: true })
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
      // A relay message holds 4 KB: when the list is longer, the furthest reminders wait for a later sync.
      const near = [...list].sort((a, b) => a.at - b.at)
      let body = { rem: 1, ep: sub.endpoint, ...(await sealReminders(near, publicKey)) }
      while (JSON.stringify(body).length > 4000 && near.pop()) body = { ...body, ...(await sealReminders(near, publicKey)) }
      await relay(body)
      last = sig
    } catch {
      /* offline or not set up yet: the next change or the next open tries again */
    }
  }, 1500)
}
