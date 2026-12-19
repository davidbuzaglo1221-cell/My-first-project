/**
 * The app scrolls inside its main view, not the page itself. On iPhone a scrolling page stretches as a whole when
 * pulled past its end, taking the tab bar and the menu button with it (David, 19.12.2026). With the page locked and
 * only the view scrolling, the bars stay put and the content moves alone.
 */
export const scroller = (): HTMLElement => document.querySelector<HTMLElement>('main.view') ?? (document.scrollingElement as HTMLElement) ?? document.documentElement
export const scrollY = () => scroller().scrollTop
export const scrollTo = (top: number, behavior: ScrollBehavior = 'auto') => scroller().scrollTo({ top, behavior })
/** Every scroll of the view (it is rebuilt on each screen, so the listener sits on the document, in the capture phase). */
export function onScroll(f: () => void) {
  document.addEventListener('scroll', f, { passive: true, capture: true })
  return () => document.removeEventListener('scroll', f, { capture: true })
}
