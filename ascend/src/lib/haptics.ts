/**
 * A light tap under the finger on every button. Android: the Vibration API.
 * iPhone Safari has no Vibration API; toggling a native switch control gives the system tick (iOS 18+), so we use that.
 * shortcut: the iOS switch tick is undocumented, may stop working in a future iOS; then there is simply no tick.
 */
let label: HTMLLabelElement | null = null

function iosTick() {
  if (!label) {
    label = document.createElement('label')
    label.setAttribute('aria-hidden', 'true')
    label.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden;left:-99px'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    input.tabIndex = -1
    label.appendChild(input)
    document.body.appendChild(label)
  }
  label.click()
}

export function haptic(pattern: number | number[] = 8) {
  try {
    if (localStorage.getItem('hamasa:haptics') === 'off') return
    if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern)
    else if (/iP(hone|ad|od)/.test(navigator.userAgent)) iosTick()
  } catch {
    /* no haptics on this device */
  }
}

/** The buttons that matter: a firmer double tap and a wave of light from the finger. */
export const STRONG = '.btn--primary, .cgoal__go, .edge__do, .ed-feature, .spark__open, .epath__next, .intro__enter, [data-press]'

/** One listener for the whole app: any button or link-like control ticks when pressed; the strong ones press back. */
export function installHaptics() {
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as HTMLElement | null)?.closest?.('button, [role="button"], a[href], .tab')
      if (el && !(el as HTMLButtonElement).disabled) haptic(el.matches(STRONG) ? [12, 34, 18] : 8)
    },
    true,
  )
  document.addEventListener(
    'pointerdown',
    (e) => {
      const el = (e.target as HTMLElement | null)?.closest?.(STRONG) as HTMLElement | null
      if (!el || (el as HTMLButtonElement).disabled || matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const r = el.getBoundingClientRect()
      if (getComputedStyle(el).position === 'static') el.style.position = 'relative'
      // The wave lives in its own clipped layer, so the button keeps its overflow (badges, glows).
      const box = document.createElement('span')
      box.className = 'press-wave'
      box.setAttribute('aria-hidden', 'true')
      const dot = document.createElement('i')
      const size = Math.hypot(r.width, r.height) * 2
      dot.style.cssText = `left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px;width:${size}px;height:${size}px`
      box.appendChild(dot)
      el.appendChild(box)
      dot.addEventListener('animationend', () => box.remove(), { once: true })
      setTimeout(() => box.remove(), 1200)
    },
    { capture: true, passive: true },
  )
}
