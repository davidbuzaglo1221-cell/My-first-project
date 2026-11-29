import { categories } from '../content'
import { CATEGORY_PHOTO } from '../content/topics'
import { addDays, dayKey } from '../lib/dates'
import { categoryMastery } from '../lib/insights'
import { todayChecks } from '../lib/daily'
import { mastery, meditatedToday, myText, readToday, readWhenNow, tasksFor, toggleMeditated } from '../lib/mastery'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { BackButton } from '../ui/Kit'
import { toast } from '../ui/uiState'

/** One round story: a glowing ring while it waits for you, a quiet ring with a check once it is done. */
function Story({ label, img, glyph, done, onClick, badge }: { label: string; img?: string; glyph?: string; done?: boolean; onClick: () => void; badge?: string }) {
  return (
    <button className={`story ${done ? 'is-done' : 'is-due'}`} onClick={onClick} aria-label={`${label}${done ? ', בוצע' : ''}`}>
      <span className="story__ring">
        <span className="story__face" style={img ? { backgroundImage: `url(photos/${img}.webp)` } : undefined}>
          {glyph && <span className="story__glyph">{glyph}</span>}
          {done && (
            <span className="story__check" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
            </span>
          )}
        </span>
        {badge && <span className="story__badge">{badge}</span>}
      </span>
      <span className="story__label">{label}</span>
    </button>
  )
}

/** Everything in one place: today's must-dos as glowing circles, the learning worlds, tomorrow, and settings. */
export function Hub() {
  const s = useStore((x) => x)
  const today = tasksFor(s)
  const openToday = today.filter((t) => !t.done).length
  const tomorrow = tasksFor(s, dayKey(addDays(new Date(), 1)))
  const c = todayChecks(s)
  const med = meditatedToday(s) || c.practice
  const w = readWhenNow()
  const read = readToday(s, w)
  const hasText = !!myText(s)
  const closed = !!mastery(s).days?.[dayKey()]?.closed
  const doneCount = [med, read, today.length > 0 && openToday === 0, c.chapter, closed].filter(Boolean).length
  return (
    <div className="screen hub">
      <header className="photohero photohero--short">
        <img src="photos/home.webp" alt="" decoding="async" />
        <div className="photohero__top">
          <BackButton fallback="/" />
        </div>
        <div className="photohero__text">
          <span className="photohero__kicker">הכל במקום אחד</span>
          <h1>{doneCount === 5 ? 'היום שלך סגור' : `${doneCount} מתוך 5 היום`}</h1>
          <p>{doneCount === 5 ? 'כל מה שתכננת, נעשה.' : 'מה שזוהר עוד מחכה לך.'}</p>
        </div>
      </header>

      <section className="block">
        <h2 className="glist__title">היום</h2>
        <div className="stories" role="list">
          <Story label="מדיטציה" img="calm" done={med} onClick={() => (toggleMeditated(), toast(meditatedToday(s) ? 'הסימון בוטל' : 'מדיטציה סומנה. יום טוב'))} />
          <Story label={w === 'morning' ? 'טקסט בוקר' : 'טקסט ערב'} img="evening" done={hasText && read} onClick={() => navigate('/texts')} />
          <Story label="משימות" img="summit" done={today.length > 0 && openToday === 0} badge={openToday ? String(openToday) : undefined} onClick={() => navigate('/mastery/day')} />
          <Story label="פרק היום" img="library" done={c.chapter} onClick={() => navigate('/explore')} />
          <Story label="סיכום ערב" img="sleep" done={closed} onClick={() => navigate('/evening')} />
        </div>
      </section>

      <section className="block">
        <h2 className="glist__title">מה ללמוד</h2>
        <div className="stories" role="list">
          {categories.map((cat) => {
            const m = categoryMastery(s, cat.id)
            return <Story key={cat.id} label={cat.short} img={CATEGORY_PHOTO[cat.id]?.img} done={m.total > 0 && m.done >= m.total} onClick={() => navigate(`/explore/${cat.id}`)} />
          })}
        </div>
      </section>

      <section className="block">
        <h2 className="glist__title">מחר</h2>
        <ul className="glist">
          {tomorrow.length ? (
            tomorrow
              .sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
              .slice(0, 5)
              .map((t) => (
                <li key={t.id}>
                  <button className="glist__row" onClick={() => navigate('/tomorrow')}>
                    <span className="glist__body">
                      <strong>{t.text}</strong>
                    </span>
                    {t.time && <span className="mtime">{t.time}</span>}
                  </button>
                </li>
              ))
          ) : (
            <li>
              <button className="glist__row" onClick={() => navigate('/tomorrow')}>
                <span className="glist__body">
                  <strong>לתכנן את מחר</strong>
                  <small>מה, ומתי. עם תזכורת בשעה שתבחר</small>
                </span>
              </button>
            </li>
          )}
        </ul>
      </section>

      <section className="block">
        <ul className="glist">
          <li>
            <button className="glist__row" onClick={() => navigate('/settings')}>
              <span className="glist__body">
                <strong>הגדרות ופרופיל</strong>
                <small>שם, קריין, התראות וגיבוי</small>
              </span>
            </button>
          </li>
        </ul>
      </section>
    </div>
  )
}
