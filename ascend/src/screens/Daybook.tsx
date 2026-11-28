import { addDays, dayKey, greeting } from '../lib/dates'
import { mastery, moveTask, quickTask, setDay, tasksFor, toggleTask } from '../lib/mastery'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { voiceLine } from '../lib/voice'
import { IconCheck } from '../ui/Icons'
import { toast } from '../ui/uiState'
import { QuickAdd, ReadAloud } from './Mastery'

/** Clean morning: the user's own text and today's tasks, nothing else. */
export function Morning() {
  const s = useStore((x) => x)
  const today = tasksFor(s).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
  return (
    <div className="screen dbook dbook--morning">
      <header className="photohero photohero--short">
        <img src="photos/summit.webp" alt="" decoding="async" />
        <div className="photohero__text">
          <span className="photohero__kicker">{greeting()}{s.name ? `, ${s.name}` : ''}</span>
          <h1>הבוקר שלך</h1>
          <p>{voiceLine()}</p>
        </div>
      </header>
      <ReadAloud fixed="morning" />
      <section className="block">
        <h2 className="glist__title">המשימות של היום</h2>
        <QuickAdd day={dayKey()} placeholder="עוד משימה להיום" />
        {today.length > 0 && (
          <ul className="glist">
            {today.map((t) => (
              <li key={t.id} className={t.done ? 'is-done' : ''}>
                <div className="glist__row">
                  <button className={`cbox ${t.done ? 'is-on' : ''}`} onClick={() => toggleTask(t.id)} aria-label={`סמן ${t.text}`}>
                    {t.done && <IconCheck size={12} />}
                  </button>
                  <span className="glist__body">
                    <strong>{t.text}</strong>
                  </span>
                  <span className="mtime">{t.time ?? ''}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
      <button className="btn btn--primary btn--big dbook__go" onClick={() => navigate('/')}>
        יוצאים ליום
      </button>
    </div>
  )
}

/** One minute in the evening: what was done, what moves to tomorrow, tomorrow's tasks and the evening text. */
export function Evening() {
  const s = useStore((x) => x)
  const today = tasksFor(s)
  const open = today.filter((t) => !t.done)
  const done = today.filter((t) => t.done)
  const tomorrow = dayKey(addDays(new Date(), 1))
  const next = tasksFor(s, tomorrow).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
  const closed = mastery(s).days?.[dayKey()]?.closed
  return (
    <div className="screen dbook dbook--evening">
      <header className="photohero photohero--short">
        <img src="photos/sleep.webp" alt="" decoding="async" />
        <div className="photohero__text">
          <span className="photohero__kicker">סיכום היום</span>
          <h1>סוגרים את היום</h1>
          <p>{today.length ? `עשית ${done.length} מתוך ${today.length}.` : 'עוד לא רשמת משימות להיום.'}</p>
        </div>
      </header>

      {today.length > 0 && (
        <section className="block">
          <h2 className="glist__title">היום</h2>
          <ul className="glist">
            {today.map((t) => (
              <li key={t.id} className={t.done ? 'is-done' : ''}>
                <div className="glist__row">
                  <button className={`cbox ${t.done ? 'is-on' : ''}`} onClick={() => toggleTask(t.id)} aria-label={`סמן ${t.text}`}>
                    {t.done && <IconCheck size={12} />}
                  </button>
                  <span className="glist__body">
                    <strong>{t.text}</strong>
                  </span>
                  {!t.done && (
                    <button className="btn btn--text" onClick={() => moveTask(t.id, tomorrow)}>
                      למחר
                    </button>
                  )}
                </div>
              </li>
            ))}
          </ul>
          {open.length > 1 && (
            <button className="btn btn--ghost dbook__all" onClick={() => (open.forEach((t) => moveTask(t.id, tomorrow)), toast(`${open.length} משימות עברו למחר`))}>
              להעביר את כל השאר למחר
            </button>
          )}
        </section>
      )}

      <section className="block" id="tomorrow">
        <h2 className="glist__title">מחר</h2>
        <QuickAdd day={tomorrow} placeholder="מה מחר? למשל: רופא שיניים 10:30" />
        {next.length > 0 && (
          <ul className="glist">
            {next.map((t) => (
              <li key={t.id}>
                <div className="glist__row">
                  <span className="mtime">{t.time ?? ''}</span>
                  <span className="glist__body">
                    <strong>{t.text}</strong>
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ReadAloud fixed="evening" />

      <button
        className={`btn btn--big dbook__go ${closed ? 'btn--done' : 'btn--primary'}`}
        onClick={() => {
          setDay({ closed: Date.now() })
          toast('היום נסגר. לילה טוב')
          navigate('/')
        }}
      >
        {closed ? 'היום כבר נסגר' : 'סיימתי את היום'}
      </button>
    </div>
  )
}

/** The first open of a morning lands on the clean morning screen, once a day. */
export function maybeMorning() {
  try {
    if (navigator.webdriver) return false // automated checks always start where they asked
    const h = new Date().getHours()
    const k = 'hamasa:morning-shown'
    if (h < 4 || h >= 11 || localStorage.getItem(k) === dayKey()) return false
    localStorage.setItem(k, dayKey())
    return true
  } catch {
    return false
  }
}
