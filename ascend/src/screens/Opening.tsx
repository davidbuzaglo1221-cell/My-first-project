import { useEffect, useRef, useState } from 'react'
import { books } from '../content'
import { store } from '../lib/store'
import { Cover } from '../ui/Cover'

/** The entrance wall: what this app is for, in pictures. Books, the watch, the training, the suit, the car. */
const WALL = [
  ['x6', 'k-cant-hurt-me', 'w1', 'x11', 'c1', 'k-48-laws-of-power', 'x2', 's5', 'w4'],
  ['x8', 'y1', 'k-art-of-war', 'b3', 'w2', 'x10', 'k-extreme-ownership', 'g1', 'r2'],
  ['x5', 'k-atomic-habits', 'w3', 'x9', 'y2', 'k-rich-dad-poor-dad', 's2', 'b1', 'k-deep-work'],
  ['g5', 'w5', 'k-never-split-the-difference', 'x4', 'c2', 'k-think-and-grow-rich', 'x7', 's4', 'k-mindset'],
  ['b2', 'k-psychology-of-money', 'w7', 'x11', 'g2', 'k-obstacle-is-the-way', 'c3', 'r1', 'k-zero-to-one'],
  ['g3', 'k-meditations', 'w6', 's7', 'g4', 'k-power-of-now', 'x6', 'y1', 'x2'],
  ['x9', 'c1', 'k-cant-hurt-me', 'x5', 'w2', 'b1', 'k-atomic-habits', 'x8', 'y2'],
]

const INSIDE = [
  { img: 'library', kicker: 'הספרייה', title: `${books.length} ספרים גדולים, כל ספר במלואו`, line: 'לקרוא או להקשיב, בקריינות חיה. רק העיקר, בלי מילוי.', books: true },
  { img: 'assistant', kicker: 'עוזר אישי', title: 'שואל את השאלה הנכונה', line: 'מטרה אחת, התחייבויות שהוא חוזר אליהן, וכל שיחה נגמרת בצעד אחד.' },
  { img: 'calm', kicker: 'מהישרדות לחופש', title: 'ללמד את הגוף להירגע', line: 'שלושים יום, נשימה ומדיטציות. מהמצב שבו שורדים, למצב שבו בוחרים.', pos: '50% 62%' },
  { img: 'situation', kicker: 'כל יום משהו חדש', title: 'האפליקציה פונה אליך', line: 'מצב מהחיים בבוקר, שאלה קטנה בערב. בלי שתצטרך לזכור.', pos: '38% 50%' },
  { img: 'progress', kicker: 'המסע', title: 'רואים את הדרך', line: 'כל פרק, כל יום וכל צעד נשמרים. רק מה שבאמת עשית.' },
]

/**
 * The entrance: seven rows of pictures racing past, edge to edge (books, watches, training, suits, cars); the mark and the name;
 * then, scrolling down, what waits inside, one photograph per world. Shown once per launch.
 */
export function Opening({ onEnter }: { onEnter: () => void }) {
  const [leaving, setLeaving] = useState(false)
  const [ready, setReady] = useState(false)
  const [moving, setMoving] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 500)
    const el = root.current
    // The wall stands still on the poster until its first pictures are in, then it starts racing.
    const imgs = [...(el?.querySelectorAll<HTMLImageElement>('.opwall img[loading="eager"]') ?? [])]
    let gone = false
    const go = () => !gone && setMoving(true)
    const safety = setTimeout(go, 1600)
    Promise.all(imgs.map((i) => (i.complete ? null : new Promise((r) => ((i.onload = r), (i.onerror = r)))))).then(go)
    const io = new IntersectionObserver((es) => es.forEach((e) => e.isIntersecting && e.target.classList.add('is-in')), { root: el, threshold: 0.22 })
    el?.querySelectorAll('.opin').forEach((n) => io.observe(n))
    return () => ((gone = true), clearTimeout(t), clearTimeout(safety), io.disconnect())
  }, [])
  const enter = () => {
    if (leaving) return
    setLeaving(true)
    store.set({ onboarded: true }, { immediate: true })
    setTimeout(onEnter, 650)
  }
  const chapters = books.reduce((a, b) => a + b.lessons.length, 0)
  return (
    <div ref={root} className={`opening ${leaving ? 'is-leaving' : ''} ${ready ? 'is-ready' : ''} ${moving ? 'is-moving' : ''}`}>
      <section className="ophero" style={{ backgroundImage: "url(wall/poster.webp)" }}>
        <div className="opwall" aria-hidden="true">
          {WALL.map((row, r) => (
            <div key={r} className={`opwall__row opwall__row--${r + 1}`}>
              {[...row, ...row].map((k, i) => (
                <span key={i} className={`opwall__tile ${k.startsWith('k-') ? 'is-book' : ''}`}>
                  <img src={`wall/${k}.webp`} alt="" decoding="async" loading={i < row.length ? 'eager' : 'lazy'} width={300} height={450} />
                </span>
              ))}
            </div>
          ))}
        </div>
        <div className="ophero__shade" aria-hidden="true" />
        <p className="opening__kicker">MY JOURNEY</p>
        <div className="opening__body">
          <h1 className="opening__brand">המסע שלי</h1>
          <span className="opening__line" aria-hidden="true" />
          <p className="opening__lead">
            {books.length} ספרים, {chapters} פרקים, עוזר אישי ותוכנית יומית. כל מה שצריך כדי להפוך לגרסה הבאה שלך.
          </p>
          <button className="opening__enter" onClick={enter}>
            כניסה
          </button>
        </div>
      </section>

      <section className="opinside" aria-label="העולמות באפליקציה">
        {INSIDE.map((x) => (
          <article key={x.img} className="opin">
            <img src={`photos/${x.img}.webp`} alt="" loading="lazy" decoding="async" style={x.pos ? { objectPosition: x.pos } : undefined} />
            <div className="opin__text">
              <small>{x.kicker}</small>
              <h3>{x.title}</h3>
              <p>{x.line}</p>
            </div>
            {x.books && (
              <div className="opening__wall" aria-hidden="true">
                <div className="owall__row">
                  {[...books, ...books].map((b, i) => (
                    <Cover key={i} book={b} size="md" eager={i < 10} />
                  ))}
                </div>
              </div>
            )}
          </article>
        ))}
        <button className="opening__enter opening__enter--end" onClick={enter}>
          כניסה אל המסע שלי
        </button>
      </section>
    </div>
  )
}
