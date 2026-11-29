import { addDays, dayKey, greeting } from '../lib/dates'
import { mastery, moveTask, quickTask, setDay, tasksFor, toggleTask } from '../lib/mastery'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { voiceLine } from '../lib/voice'
import { IconCheck } from '../ui/Icons'
import { toast } from '../ui/uiState'
import { MeditationRow, QuickAdd, ReadAloud } from './Mastery'
import { Bell, DayNav } from '../ui/DayNav'
import { readStreak, removeTask } from '../lib/mastery'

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
      <MeditationRow />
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
                  {t.time && <Bell t={t} />}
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
      <DayNav />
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
                  <span className="glist__body">
                    <strong>{t.text}</strong>
                  </span>
                  {t.time && <Bell t={t} />}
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

/** Tomorrow, planned tonight: what, and when. A task with a time sends a reminder at that time. */
export function Tomorrow() {
  const s = useStore((x) => x)
  const tomorrow = dayKey(addDays(new Date(), 1))
  const next = tasksFor(s, tomorrow).sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'))
  const d = addDays(new Date(), 1)
  const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת']
  return (
    <div className="screen dbook dbook--tomorrow">
      <DayNav />
      <header className="photohero photohero--short">
        <img src="photos/mindset.webp" alt="" decoding="async" />
        <div className="photohero__text">
          <span className="photohero__kicker">{`יום ${DAYS[d.getDay()]}, ${d.getDate()}.${d.getMonth() + 1}`}</span>
          <h1>מחר מתחיל הערב</h1>
          <p>{next.length ? `${next.length} דברים מתוכננים.` : 'מה שנרשם היום, קורה מחר.'}</p>
        </div>
      </header>
      <section className="block" id="tomorrow">
        <QuickAdd day={tomorrow} placeholder="מה מחר? למשל: רופא שיניים" />
        {next.length > 0 ? (
          <ul className="glist dtimeline">
            {next.map((t) => (
              <li key={t.id}>
                <div className="glist__row">
                  <span className="glist__body">
                    <strong>{t.text}</strong>
                  </span>
                  {t.time && <Bell t={t} />}
                  <button className="btn btn--text mdel" onClick={() => removeTask(t.id)} aria-label={`מחק ${t.text}`}>
                    מחק
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mempty">כתוב משימה, ובחר שעה אם תרצה תזכורת.</p>
        )}
      </section>
    </div>
  )
}

/** Reading aloud: the morning text and the evening text, and the days in a row. */
export function Read() {
  const s = useStore((x) => x)
  const streak = readStreak(s)
  return (
    <div className="screen dbook dbook--read">
      <DayNav />
      <header className="photohero photohero--short">
        <img src="photos/calm.webp" alt="" decoding="async" style={{ objectPosition: '50% 62%' }} />
        <div className="photohero__text">
          <span className="photohero__kicker">קריאה בקול</span>
          <h1>המילים שלך, בקול שלך</h1>
          <p>{streak > 1 ? `${streak} ימים ברצף.` : 'בוקר וערב. דקה אחת בכל פעם.'}</p>
        </div>
      </header>
      <ReadAloud />
    </div>
  )
}
