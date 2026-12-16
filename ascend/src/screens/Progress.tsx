import { allBooks, books, categories } from '../content'
import { bookPercent, libraryStats } from '../lib/learn'
import { Learned } from '../ui/Books'
import { Cover } from '../ui/Cover'
import { hebrewWeekday } from '../lib/dates'
import { achievementList, categoryMastery, completedIds, consistency, heatmap, totalSeconds, weekSeries } from '../lib/insights'
import { navigate } from '../lib/router'
import { useStore } from '../lib/store'
import { streakOf } from '../lib/streak'
import { weekReview } from '../lib/weekly'
import { Bar, SectionHead } from '../ui/Kit'

const fmtHours = (sec: number) => {
  const m = Math.round(sec / 60)
  if (m < 60) return { v: String(m), u: 'דקות' }
  return { v: (m / 60).toFixed(m < 600 ? 1 : 0), u: 'שעות' }
}

export function Progress() {
  const s = useStore((x) => x)
  const week = weekSeries(s)
  const goal = s.dailyGoalMin * 60
  const max = Math.max(goal * 1.25, ...week.map((d) => d.seconds))
  const total = fmtHours(totalSeconds(s))
  const cons = Math.round(consistency(s) * 100)
  const cells = heatmap(s, 15)
  const weekTotal = Math.round(week.reduce((a, d) => a + d.seconds, 0) / 60)
  const exercises = Object.keys(s.actions).length

  return (
    <div className="screen progress">
      <header className="ach-head">
        <h1>הישגים</h1>
        <p>{Object.keys(s.achievements).length} מתוך {achievementList.length} נפתחו. כל אחד מהם נפתח רק ממה שבאמת עשית.</p>
      </header>

      {(() => {
        const next = achievementList.find((a) => !s.achievements[a.id])
        const last = achievementList.filter((a) => s.achievements[a.id]).sort((a, b) => s.achievements[b.id] - s.achievements[a.id])[0]
        const hero = next ?? last
        if (!hero) return null
        return (
          <section className={`ach-hero ${next ? '' : 'is-on'}`}>
            <Hex on={!next} size={132} />
            <strong>{hero.title}</strong>
            <span>{next ? `ההישג הבא: ${hero.detail}` : hero.detail}</span>
          </section>
        )
      })()}

      <ul className="badges badges--hex">
        {achievementList.map((a, n) => {
          const at = s.achievements[a.id]
          return (
            <li key={a.id} className={`badge ${at ? 'is-on' : ''}`} style={{ ['--n' as string]: n }}>
              <Hex on={!!at} size={64} />
              <strong>{a.title}</strong>
              <span>{a.detail}</span>
            </li>
          )
        })}
      </ul>

      <h2 className="ach-sub">ההתקדמות שלך</h2>

      <ProgressBooks />


      <section className="stats">
        <div className="stat stat--lead">
          <strong>{streakOf(s).count}</strong>
          <span>ימים ברצף</span>
          <small>השיא שלך: {streakOf(s).best}</small>
        </div>
        <div className="stat">
          <strong>{total.v}</strong>
          <span>{total.u} של למידה</span>
        </div>
        <div className="stat">
          <strong>{completedIds(s).length}</strong>
          <span>פרקים הושלמו</span>
        </div>
        <div className="stat">
          <strong>{exercises}</strong>
          <span>תרגילים בוצעו</span>
        </div>
        <div className="stat">
          <strong>{cons}%</strong>
          <span>עקביות בחודש</span>
        </div>
      </section>

      <section className="block">
        <SectionHead title="השבוע" sub={`${weekTotal} דקות, יעד של ${s.dailyGoalMin} דקות ביום`} />
        <div className="weekchart" role="img" aria-label={`האזנה בשבעת הימים האחרונים, סך הכל ${weekTotal} דקות`}>
          <div className="weekchart__goal" style={{ bottom: `${(goal / max) * 100}%` }}>
            <span>יעד</span>
          </div>
          {week.map((d, i) => (
            <div key={d.key} className={`weekchart__col ${d.seconds >= goal ? 'is-met' : ''} ${i === 6 ? 'is-today' : ''}`}>
              <div className="weekchart__bar" style={{ height: `${Math.max(2, (d.seconds / max) * 100)}%` }} title={`${Math.round(d.seconds / 60)} דקות`} />
              <span>{hebrewWeekday(d.date)}</span>
            </div>
          ))}
        </div>
        <WeekReview />
      </section>

      <section className="block">
        <SectionHead title="מפת העקביות" sub="חמישה עשר השבועות האחרונים" />
        <div className="heat" role="img" aria-label="מפת ימי פעילות">
          {cells.map((c) => (
            <i
              key={c.key}
              className={c.future ? 'is-future' : c.seconds >= goal ? 'l3' : c.seconds >= goal / 2 ? 'l2' : c.seconds >= 60 ? 'l1' : ''}
              title={`${c.key}: ${Math.round(c.seconds / 60)} דקות`}
            />
          ))}
        </div>
        <div className="heat__legend">
          <span>פחות</span>
          <i />
          <i className="l1" />
          <i className="l2" />
          <i className="l3" />
          <span>יותר</span>
        </div>
      </section>

      <section className="block">
        <SectionHead title="שליטה בתחומים" sub="פרקים שהושלמו בכל תחום" />
        <ul className="mastery">
          {categories.map((c) => {
            const m = categoryMastery(s, c.id)
            return (
              <li key={c.id}>
                <button onClick={() => navigate(`/explore/${c.id}`)}>
                  <span className="mastery__name">{c.name}</span>
                  <span className="mastery__n">
                    {m.done}/{m.total}
                  </span>
                  <Bar value={m.ratio} />
                </button>
              </li>
            )
          })}
        </ul>
      </section>

    </div>
  )
}

/** A badge: a hexagon of molten gold when earned, dark stone with a lock while still ahead of you. */
function Hex({ on, size }: { on: boolean; size: number }) {
  const id = on ? 'hexg' : 'hexs'
  return (
    <svg className={`hex ${on ? 'is-on' : ''}`} width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="64" gradientUnits="userSpaceOnUse">
          {on ? (<><stop offset="0" stopColor="#ffe2a8" /><stop offset=".5" stopColor="#f2a33a" /><stop offset="1" stopColor="#a8480a" /></>) : (<><stop offset="0" stopColor="#2a2420" /><stop offset="1" stopColor="#0e0c0b" /></>)}
        </linearGradient>
      </defs>
      <path d="M32 3 57 17.5v29L32 61 7 46.5v-29z" fill={`url(#${id})`} stroke={on ? '#ffd08a' : 'rgba(255,140,60,.25)'} strokeWidth="1.5" />
      <path d="M32 11 50 21.5v21L32 53 14 42.5v-21z" fill="none" stroke={on ? 'rgba(90,30,0,.45)' : 'rgba(255,255,255,.06)'} strokeWidth="1.2" />
      {on ? (
        <path d="M21 39h22l2.5-14-8 6L32 21l-5.5 10-8-6z" fill="#3a1602" fillOpacity=".78" stroke="#3a1602" strokeOpacity=".5" strokeLinejoin="round" />
      ) : (
        <g fill="none" stroke="rgba(251,243,234,.4)" strokeWidth="2" strokeLinecap="round"><rect x="25" y="30" width="14" height="11" rx="2" /><path d="M28 30v-3a4 4 0 0 1 8 0v3" /></g>
      )}
    </svg>
  )
}

function ProgressBooks() {
  const s = useStore((x) => x)
  const st = libraryStats(s)
  const learned = allBooks.map((b) => ({ b, p: bookPercent(s, b) })).filter((x) => x.p > 0).sort((a, b) => b.p - a.p)
  const quizzes = Object.entries(s.quiz ?? {}).filter(([k]) => k.startsWith('book:'))
  return (
    <>
      <section className="libprog">
        <div className="libprog__big">
          <strong>{st.percent}%</strong>
          <span>מכל הספרייה</span>
        </div>
        <Learned value={st.percent} />
        <div className="libprog__row">
          <span>
            <b>{st.done}</b>/{st.chapters} פרקים
          </span>
          <span>
            <b>{st.booksDone}</b> ספרים הושלמו
          </span>
          <span>
            <b>{st.booksActive}</b> בתהליך
          </span>
          <span>
            <b>{quizzes.length}</b> מבחנים
          </span>
        </div>
      </section>
      <section className="block">
        <SectionHead title="מה למדתי בכל ספר" sub={learned.length ? undefined : 'כל פרק שתשמע או תקרא עד הסוף ייספר כאן'} />
        <div className="booksprog">
          {learned.map(({ b, p }) => {
            const q = s.quiz?.[`book:${b.id}`]
            return (
              <button key={b.id} className="bprog" onClick={() => navigate(`/book/${b.id}`)}>
                <Cover book={b} size="xs" />
                <span className="bprog__body">
                  <strong>{b.title}</strong>
                  <Learned value={p} />
                </span>
                {q && <span className="bprog__quiz">מבחן {Math.round(q.best * 100)}%</span>}
              </button>
            )
          })}
        </div>
      </section>
    </>
  )
}

/** The weekly review, inside "this week": what you did, against the week before, and which habits got stronger. */
function WeekReview() {
  const s = useStore((x) => x)
  const w = weekReview(s)
  const delta = (now: number, before: number) => {
    const d = now - before
    if (!before && !now) return null
    if (d === 0) return <span className="wk__d">כמו בשבוע שעבר</span>
    return <span className={`wk__d ${d > 0 ? 'is-up' : 'is-down'}`}>{d > 0 ? `${d} יותר מבשבוע שעבר` : `${-d} פחות מבשבוע שעבר`}</span>
  }
  return (
    <div className="wk" aria-label="הסיכום השבועי">
      <h3 className="wk__title">מה עשית השבוע</h3>
      {w.empty ? (
        <p className="wk__empty">השבוע עוד ריק. פרק אחד או סימון של הרגל, וזה יתחיל להתמלא.</p>
      ) : (
        <ol className="wk__rows">
          {w.rows.map((r, i) => (
            <li key={r.id}>
              <span className="wk__n">{String(i + 1).padStart(2, '0')}</span>
              <span className="wk__label">{r.label}</span>
              <span className="wk__v">
                <strong>{r.now}</strong>
                {delta(r.now, r.before)}
              </span>
            </li>
          ))}
        </ol>
      )}
      {w.habits.length > 0 && (
        <>
          <h3 className="wk__title">
            ההרגלים שלך {w.stronger > 0 && <small>{w.stronger === 1 ? 'הרגל אחד התחזק השבוע' : `${w.stronger} הרגלים התחזקו השבוע`}</small>}
          </h3>
          <ul className="wk__habits">
            {w.habits.map((h) => (
              <li key={h.id}>
                <button className="wk__habit" onClick={() => navigate('/growth')}>
                  <span className="wk__htext">
                    {h.cue && <em>{h.cue}</em>} {h.text}
                  </span>
                  <span className="wk__hmeta">
                    <span className="wk__bar" aria-hidden="true">
                      <i style={{ transform: `scaleX(${Math.max(0.02, h.ratio)})` }} />
                    </span>
                    <span className="wk__count">{h.automatic ? 'נעשה טבעי' : `${h.days} מתוך ${w.total}`}</span>
                    <span className="wk__week">{h.now} מתוך 7 השבוע</span>
                    {h.stronger && <span className="wk__tag">התחזק</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  )
}
