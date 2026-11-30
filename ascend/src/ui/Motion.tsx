import { useEffect } from 'react'

/**
 * The living layer: cards rise as they enter the screen, and the glass catches a highlight that slides with scroll.
 * Runs once for the whole app; everything is CSS driven, so a screen that misses the observer still renders whole.
 */
export function useMotion(key: string) {
  useEffect(() => {
    const still = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (still) return
    const root = document.querySelector('.view')
    if (!root) return
    const els = Array.from(root.querySelectorAll<HTMLElement>('.block, .tpart, .ed-feature, .tpeek, .jcard, .jsection, .glist, .tlist, .snext, .smedals, .life-goal, .tgrid > *, .cn4row, .showcase, .homemenu, .learnrow'))
    const vh = window.innerHeight
    els.forEach((el) => {
      if (el.getBoundingClientRect().top > vh * 0.92) el.classList.add('rv')
    })
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            e.target.classList.add('rv-in')
            io.unobserve(e.target)
          }
        })
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0.06 },
    )
    els.filter((el) => el.classList.contains('rv')).forEach((el) => io.observe(el))
    // Never leave anything hidden: everything shows within two seconds whatever the observer does.
    const t = setTimeout(() => els.forEach((el) => el.classList.add('rv-in')), 2000)
    return () => (io.disconnect(), clearTimeout(t))
  }, [key])

  useEffect(() => {
    let raf = 0
    const on = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => document.documentElement.style.setProperty('--sheen', `${(window.scrollY * 0.35) % 600}px`))
    }
    window.addEventListener('scroll', on, { passive: true })
    return () => (window.removeEventListener('scroll', on), cancelAnimationFrame(raf))
  }, [])
}
