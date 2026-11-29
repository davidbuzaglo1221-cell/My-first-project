import { useState } from 'react'
import { lessonIndex } from '../content'
import { dayKey } from '../lib/dates'
import {
  WORKOUT_KINDS,
  addWater,
  body,
  bodyStats,
  logMove,
  logWorkout,
  money,
  moneyStats,
  nis,
  removeMove,
  removeWorkout,
  setEnergy,
  setGoal,
  setMonthly,
  setWeekly,
  type MoveKind,
  type WorkoutKind,
} from '../lib/life'
import { navigate } from '../lib/router'
import { useStore, type AppState } from '../lib/store'
import { toast } from '../ui/uiState'
import { Hero } from './Mastery'
import { IconChevron } from '../ui/Icons'

const DAYS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש']
const ENERGY = ['ריק', 'נמוך', 'בסדר', 'טוב', 'מלא']
const EFFORT = ['קל', 'נוח', 'בינוני', 'קשה', 'מקסימום']
const when = (t: number) => {
  const d = new Date(t)
  const today = dayKey()
  const k = dayKey(d)
  const hm = d.toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })
  if (k === today) return `היום · ${hm}`
  if (k === dayKey(new Date(Date.now() - 86400000))) return `אתמול · ${hm}`
  return d.toLocaleDateString('he-IL', { day: 'numeric', month: 'long' })
}

function Links({ items }: { items: { t: string; d: string; to: string }[] }) {
  return (
    <ul className="glist life-links">
      {items.map((i) => (
        <li key={i.to}>
          <button className="glist__row" onClick={() => navigate(i.to)}>
            <span className="glist__body">
              <strong>{i.t}</strong>
              <small>{i.d}</small>
            </span>
            <IconChevron size={16} />
          </button>
        </li>
      ))}
    </ul>
  )
}

/* ====================== body ====================== */
export function BodyScreen() {
  const s = useStore((x) => x)
  const st = bodyStats(s)
  const b = body(s)
  const today = dayKey()
  const [kind, setKind] = useState<WorkoutKind>('strength')
  const [min, setMin] = useState(45)
  const [effort, setEffort] = useState(3)
  const recent = [...(b.workouts ?? [])].sort((x, y) => y.at - x.at).slice(0, 8)
  const ratio = Math.min(1, st.count / st.goal)
  return (
    <div className="screen life">
      <Hero img="fitness" kicker="כושר ואנרגיה" title="הגוף בונה את הראש" line="אימונים, אנרגיה ומים. רק מה שעשית באמת." back="/" />

      <section className="block">
        <div className="life-week">
          <div className="life-ring" style={{ ['--p' as string]: `${ratio * 100}%` }}>
            <strong>{st.count}</strong>
            <small>מתוך {st.goal}</small>
          </div>
          <div className="life-week__side">
            <span className="life-k">השבוע</span>
            <strong className="life-big">{st.count >= st.goal ? 'היעד השבועי הושג' : `עוד ${st.goal - st.count} אימונים ליעד`}</strong>
            <span className="life-sub">
              {st.minutes} דקות אימון
              {st.streak > 1 ? ` · ${st.streak} שבועות ברצף ביעד` : ''}
            </span>
          </div>
        </div>
        <ol className="life-days" aria-label="שבעת הימים האחרונים">
          {st.week.map((d) => {
            const wd = new Date(d + 'T12:00').getDay()
            return (
              <li key={d} className={`${st.trainedOn.has(d) ? 'is-on' : ''} ${d === today ? 'is-today' : ''}`}>
                <i aria-hidden="true" />
                <span>{DAYS[wd]}</span>
              </li>
            )
          })}
        </ol>
      </section>

      <section className="block">
        <h2 className="glist__title">אימון חדש</h2>
        <div className="chips" role="radiogroup" aria-label="סוג האימון">
          {WORKOUT_KINDS.map((k) => (
            <button key={k.id} role="radio" aria-checked={kind === k.id} className={`chip ${kind === k.id ? 'is-on' : ''}`} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <div className="chips" role="radiogroup" aria-label="כמה דקות">
          {[15, 30, 45, 60, 90].map((m) => (
            <button key={m} role="radio" aria-checked={min === m} className={`chip ${min === m ? 'is-on' : ''}`} onClick={() => setMin(m)}>
              {m} דק׳
            </button>
          ))}
        </div>
        <div className="chips" role="radiogroup" aria-label="כמה קשה">
          {EFFORT.map((e, i) => (
            <button key={e} role="radio" aria-checked={effort === i + 1} className={`chip ${effort === i + 1 ? 'is-on' : ''}`} onClick={() => setEffort(i + 1)}>
              {e}
            </button>
          ))}
        </div>
        <button className="btn btn--primary btn--wide life-save" onClick={() => (logWorkout(kind, min, effort), toast('האימון נשמר'))}>
          שמירת האימון
        </button>
      </section>

      <section className="block">
        <h2 className="glist__title">אנרגיה היום</h2>
        <div className="chips" role="radiogroup" aria-label="רמת האנרגיה היום">
          {ENERGY.map((e, i) => (
            <button key={e} role="radio" aria-checked={b.energy?.[today] === i + 1} className={`chip ${b.energy?.[today] === i + 1 ? 'is-on' : ''}`} onClick={() => setEnergy(i + 1)}>
              {e}
            </button>
          ))}
        </div>
        {st.energyAvg !== undefined && (
          <div className="life-bars" aria-label="אנרגיה בשבוע האחרון">
            {st.energyDays.map((v, i) => (
              <i key={i} style={{ height: `${(v / 5) * 100}%` }} className={v ? '' : 'is-empty'} />
            ))}
          </div>
        )}
        <div className="life-water">
          <span>
            <strong>{b.water?.[today] ?? 0}</strong> כוסות מים היום
          </span>
          <span className="life-water__btns">
            <button className="icon-btn" onClick={() => addWater(-1)} aria-label="כוס אחת פחות">
              −
            </button>
            <button className="icon-btn icon-btn--em" onClick={() => addWater(1)} aria-label="עוד כוס מים">
              +
            </button>
          </span>
        </div>
      </section>

      <section className="block">
        <h2 className="glist__title">יעד שבועי</h2>
        <div className="chips" role="radiogroup" aria-label="אימונים בשבוע">
          {[2, 3, 4, 5, 6].map((n) => (
            <button key={n} role="radio" aria-checked={st.goal === n} className={`chip ${st.goal === n ? 'is-on' : ''}`} onClick={() => setWeekly(n)}>
              {n} בשבוע
            </button>
          ))}
        </div>
      </section>

      <section className="block">
        <h2 className="glist__title">האימונים האחרונים</h2>
        {recent.length ? (
          <ul className="glist life-log">
            {recent.map((w) => (
              <li key={w.id} className="glist__row">
                <span className="glist__body">
                  <strong>
                    {WORKOUT_KINDS.find((k) => k.id === w.kind)?.label} · {w.min} דק׳
                  </strong>
                  <small>
                    {when(w.at)} · {EFFORT[w.effort - 1]}
                  </small>
                </span>
                <button className="life-x" onClick={() => removeWorkout(w.id)} aria-label="מחיקת האימון">
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mempty">האימון הראשון שתשמור יופיע כאן.</p>
        )}
      </section>

      <section className="block">
        <h2 className="glist__title">ממשיכים מכאן</h2>
        <Links
          items={[
            { t: 'שינה ושגרה', d: 'האנרגיה של מחר מתחילה הלילה', to: '/mastery/sleep' },
            { t: 'מדיטציות', d: 'מהישרדות לחופש, 30 יום', to: '/freedom' },
            { t: 'הרגלים ומשמעת', d: 'אתגרים שעולים איתך', to: '/mastery/discipline' },
          ]}
        />
      </section>
    </div>
  )
}

/* ====================== money ====================== */
const KINDS: { id: MoveKind; label: string; hint: string }[] = [
  { id: 'save', label: 'חיסכון', hint: 'כמה שמת בצד' },
  { id: 'sale', label: 'מכירה', hint: 'לקוח שסגרת, וכמה' },
  { id: 'learn', label: 'צעד מקצועי', hint: 'קורס, תעודה, עבודה על המקצוע' },
]
export function WealthScreen() {
  const s = useStore((x) => x)
  const m = money(s)
  const st = moneyStats(s)
  const [kind, setKind] = useState<MoveKind>('save')
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [edit, setEdit] = useState(!m.goal)
  const [gTitle, setGTitle] = useState(m.goal?.title ?? '')
  const [gTarget, setGTarget] = useState(m.goal?.target ? String(m.goal.target) : '')
  const recent = [...(m.moves ?? [])].sort((x, y) => y.at - x.at).slice(0, 10)
  const num = (v: string) => Number(v.replace(/[^\d.]/g, '')) || 0
  const save = () => {
    const a = num(amount)
    if (kind !== 'learn' && !a) return toast('כמה? כתוב סכום')
    if (kind === 'learn' && !note.trim()) return toast('מה עשית? משפט אחד')
    logMove(kind, a, note)
    setAmount('')
    setNote('')
    toast(kind === 'save' ? `נשמר: ${nis(a)} בצד` : kind === 'sale' ? 'המכירה נרשמה' : 'הצעד נרשם')
  }
  return (
    <div className="screen life">
      <Hero img="savings" kicker="כסף וחיסכון" title="כל שקל שנשמר הוא בחירה" line="חיסכון, מכירות וצמיחה מקצועית. רק מה שרשמת." back="/" pos="50% 70%" />

      <section className="block">
        {m.goal && !edit ? (
          <button className="life-goal" onClick={() => setEdit(true)} aria-label="עריכת המטרה">
            <span className="life-k">המטרה</span>
            <strong className="life-goal__t">{m.goal.title}</strong>
            <span className="life-goal__n">
              <b>{nis(st.saved)}</b> מתוך {nis(m.goal.target)}
            </span>
            <span className="life-bar" aria-hidden="true">
              <i style={{ width: `${(st.goalPct ?? 0) * 100}%` }} />
            </span>
            <small className="life-sub">{Math.round((st.goalPct ?? 0) * 100)}% מהדרך</small>
          </button>
        ) : (
          <div className="life-form">
            <h2 className="glist__title">על מה אתה חוסך?</h2>
            <label className="field">
              <span>המטרה</span>
              <input value={gTitle} onChange={(e) => setGTitle(e.target.value)} placeholder="למשל: כיסא ספר משלי" />
            </label>
            <label className="field">
              <span>הסכום</span>
              <input inputMode="numeric" value={gTarget} onChange={(e) => setGTarget(e.target.value)} placeholder="₪" />
            </label>
            <button
              className="btn btn--primary btn--wide"
              onClick={() => {
                if (!gTitle.trim() || !num(gTarget)) return toast('שם וסכום, ואפשר להתחיל')
                setGoal(gTitle, num(gTarget))
                setEdit(false)
              }}
            >
              שמירת המטרה
            </button>
          </div>
        )}
      </section>

      <section className="block">
        <ul className="cfacts mfacts">
          <li>
            <strong>{nis(st.savedMonth)}</strong>
            <span>נחסך החודש</span>
          </li>
          <li>
            <strong>{st.salesMonth}</strong>
            <span>מכירות החודש</span>
          </li>
          <li>
            <strong>{nis(st.salesAmountMonth)}</strong>
            <span>הכנסות ממכירות</span>
          </li>
          <li>
            <strong>{st.learnMonth}</strong>
            <span>צעדים מקצועיים</span>
          </li>
        </ul>
        <div className="chips" role="radiogroup" aria-label="יעד חיסכון חודשי">
          {[300, 500, 1000, 2000].map((n) => (
            <button key={n} role="radio" aria-checked={m.monthly === n} className={`chip ${m.monthly === n ? 'is-on' : ''}`} onClick={() => setMonthly(n)}>
              {nis(n)} בחודש
            </button>
          ))}
        </div>
        {st.monthlyPct !== undefined && (
          <span className="life-bar life-bar--thin" aria-label={`${Math.round(st.monthlyPct * 100)} אחוז מיעד החודש`}>
            <i style={{ width: `${st.monthlyPct * 100}%` }} />
          </span>
        )}
      </section>

      <section className="block">
        <h2 className="glist__title">לרשום</h2>
        <div className="chips" role="radiogroup" aria-label="מה לרשום">
          {KINDS.map((k) => (
            <button key={k.id} role="radio" aria-checked={kind === k.id} className={`chip ${kind === k.id ? 'is-on' : ''}`} onClick={() => setKind(k.id)}>
              {k.label}
            </button>
          ))}
        </div>
        <div className="life-form">
          {kind !== 'learn' && (
            <label className="field">
              <span>סכום</span>
              <input inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="₪" />
            </label>
          )}
          <label className="field">
            <span>{kind === 'learn' ? 'מה עשית' : 'הערה'}</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={KINDS.find((k) => k.id === kind)?.hint} />
          </label>
          <button className="btn btn--primary btn--wide" onClick={save}>
            שמירה
          </button>
        </div>
      </section>

      <section className="block">
        <h2 className="glist__title">אחרונים</h2>
        {recent.length ? (
          <ul className="glist life-log">
            {recent.map((x) => (
              <li key={x.id} className="glist__row">
                <span className="glist__body">
                  <strong>
                    {KINDS.find((k) => k.id === x.kind)?.label}
                    {x.amount ? ` · ${nis(x.amount)}` : ''}
                  </strong>
                  <small>
                    {when(x.at)}
                    {x.note ? ` · ${x.note}` : ''}
                  </small>
                </span>
                <button className="life-x" onClick={() => removeMove(x.id)} aria-label="מחיקה">
                  ×
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mempty">השקל הראשון שתשים בצד יופיע כאן.</p>
        )}
      </section>

      <section className="block">
        <h2 className="glist__title">ללמוד את זה</h2>
        <Links
          items={[
            { t: 'כסף ועושר', d: 'איך כסף באמת עובד', to: '/explore/money' },
            { t: 'עסקים ויזמות', d: 'לבנות משהו משלך', to: '/explore/business' },
            { t: 'מכירות ומשא ומתן', d: 'להשיג הסכמה בלי לוותר על עצמך', to: '/explore/persuasion' },
          ]}
        />
      </section>
    </div>
  )
}

/* ====================== history ====================== */
interface Ev {
  at: number
  kind: 'learn' | 'body' | 'money' | 'mind' | 'quiz'
  t: string
  d?: string
}
function events(s: AppState): Ev[] {
  const out: Ev[] = []
  for (const [id, p] of Object.entries(s.progress)) {
    const ref = lessonIndex[id]
    if (p.done && ref) out.push({ at: p.doneAt ?? p.last, kind: 'learn', t: `סיימת פרק ${ref.index + 1}`, d: ref.book.title })
  }
  for (const w of body(s).workouts ?? []) out.push({ at: w.at, kind: 'body', t: `אימון ${WORKOUT_KINDS.find((k) => k.id === w.kind)?.label}`, d: `${w.min} דקות · ${EFFORT[w.effort - 1]}` })
  for (const x of money(s).moves ?? [])
    out.push({ at: x.at, kind: 'money', t: x.kind === 'save' ? `שמת בצד ${nis(x.amount)}` : x.kind === 'sale' ? `מכירה${x.amount ? ` · ${nis(x.amount)}` : ''}` : 'צעד מקצועי', d: x.note })
  for (const c of Object.values(s.checkins ?? {})) out.push({ at: c.at, kind: 'mind', t: 'עצירה של דקה', d: c.q })
  for (const q of Object.entries(s.quiz ?? {})) {
    const ref = lessonIndex[q[0]]
    out.push({ at: q[1].at, kind: 'quiz', t: `בוחן · ${Math.round(q[1].best * 100)}%`, d: ref?.book.title })
  }
  for (const sp of s.speech ?? []) out.push({ at: sp.at, kind: 'mind', t: 'תרגול דיבור', d: sp.drill })
  return out.filter((e) => e.at > 0).sort((a, b) => b.at - a.at)
}
const KIND_LABEL: Record<Ev['kind'], string> = { learn: 'למידה', body: 'גוף', money: 'כסף', mind: 'נפש', quiz: 'בוחן' }

export function HistoryScreen() {
  const s = useStore((x) => x)
  const [filter, setFilter] = useState<Ev['kind'] | 'all'>('all')
  const all = events(s)
  const list = all.filter((e) => filter === 'all' || e.kind === filter).slice(0, 200)
  const days = new Set(all.map((e) => dayKey(new Date(e.at)))).size
  const groups: { day: string; items: Ev[] }[] = []
  for (const e of list) {
    const k = dayKey(new Date(e.at))
    const g = groups[groups.length - 1]
    if (g && g.day === k) g.items.push(e)
    else groups.push({ day: k, items: [e] })
  }
  const dayTitle = (k: string) =>
    k === dayKey() ? 'היום' : k === dayKey(new Date(Date.now() - 86400000)) ? 'אתמול' : new Date(k + 'T12:00').toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'long' })
  return (
    <div className="screen life">
      <Hero img="progress" kicker="היסטוריה" title="כל מה שעשית" line="יום אחרי יום, מהנתונים שלך בלבד." back="/progress" />
      <section className="block">
        <ul className="cfacts mfacts">
          <li>
            <strong>{days}</strong>
            <span>ימים פעילים</span>
          </li>
          <li>
            <strong>{all.filter((e) => e.kind === 'learn').length}</strong>
            <span>פרקים</span>
          </li>
          <li>
            <strong>{all.filter((e) => e.kind === 'body').length}</strong>
            <span>אימונים</span>
          </li>
          <li>
            <strong>{nis(moneyStats(s).saved)}</strong>
            <span>נחסך</span>
          </li>
        </ul>
        <div className="chips" role="radiogroup" aria-label="סינון">
          {(['all', 'learn', 'body', 'money', 'mind', 'quiz'] as const).map((k) => (
            <button key={k} role="radio" aria-checked={filter === k} className={`chip ${filter === k ? 'is-on' : ''}`} onClick={() => setFilter(k)}>
              {k === 'all' ? 'הכל' : KIND_LABEL[k]}
            </button>
          ))}
        </div>
      </section>
      {groups.length === 0 && <p className="mempty life-empty">כל פרק שתסיים, אימון שתשמור או שקל שתשים בצד ייכנסו לכאן.</p>}
      {groups.map((g) => (
        <section key={g.day} className="block life-day">
          <h2 className="glist__title">{dayTitle(g.day)}</h2>
          <ul className="life-tl">
            {g.items.map((e, i) => (
              <li key={i} className={`life-tl__i life-tl__i--${e.kind}`}>
                <i aria-hidden="true" />
                <span>
                  <strong>{e.t}</strong>
                  {e.d && <small>{e.d}</small>}
                </span>
                <time>{new Date(e.at).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' })}</time>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  )
}
