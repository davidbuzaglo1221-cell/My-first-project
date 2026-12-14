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

/** One listener for the whole app: any button or link-like control ticks when pressed. */
export function installHaptics() {
  document.addEventListener(
    'click',
    (e) => {
      const el = (e.target as HTMLElement | null)?.closest?.('button, [role="button"], a[href], .tab')
      if (el && !(el as HTMLButtonElement).disabled) haptic(el.matches('.btn--primary, .cgoal__go, .edge__do') ? 14 : 8)
    },
    true,
  )
}
