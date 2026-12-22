/** iPhone, opened from the home screen: the system can report a viewport shorter than the screen by the height of the
 *  status bar, and a black strip stays under the tab bar. Returns the full height to lock the frame to, or 0 to leave it. */
export function frameHeight(v: { standalone: boolean; innerWidth: number; innerHeight: number; screenWidth: number; screenHeight: number }) {
  const gap = v.screenHeight - v.innerHeight
  return v.standalone && v.innerWidth === v.screenWidth && gap >= 0 && gap <= 100 ? v.screenHeight : 0
}

export function lockFrame() {
  const fit = () => {
    const h = frameHeight({
      standalone: (navigator as unknown as { standalone?: boolean }).standalone === true,
      innerWidth, innerHeight, screenWidth: screen.width, screenHeight: screen.height,
    })
    const root = document.documentElement
    root.classList.toggle('is-framed', h > 0)
    root.style.setProperty('--frame-h', `${h}px`)
  }
  fit()
  addEventListener('resize', fit)
}
