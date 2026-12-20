import { useState } from 'react'
import { RESET_DAYS, RESET_TARGETS, RESET_WEEKS } from '../content/reset'
import { addDays, dayKey } from '../lib/dates'
import { markResetChecked, startReset, stopReset } from '../lib/mastery'
import { navigate } from '../lib/router'
import { resetStats, type ResetPlan, type UrgeVault } from '../lib/urge'
import { IconCheck } from './Icons'
import { toast } from './uiState'

/**
 * "30 יום חופשי" lives inside the encrypted urge vault: what you quit, your reasons and every day's result never leave
 * it. Outside the vault the app knows only the start day and whether today was marked, for one quiet evening nudge.
 */
export function ResetCard({ v, save }: { v: UrgeVault; save: (v: UrgeVault) => Promise<void> }) {
  const [setup, setSetup] = useState(false)
  const r = v.reset
  if (setup) return <ResetSetup goals={v.goals} onCancel={() => setSetup(false)} onStart={async (plan) => (await save({ ...v, reset: plan }), startReset(plan.start), setSetup(false), toast('יום ראשון. מתחילים'))} />
  if (!r)
    return (
      <section className="reset reset--intro">
        <span className="reset__kicker">תוכנית</span>
        <h2>30 יום חופשי</h2>
        <p>צעד קטן אחד ביום, סימון כן בכל ערב, ומסנן לכל הטלפון. נבנה רק על שיטות שנבדקו: תוכנית מראש, חיכוך, גלישה על הדחף, וסיבה אישית.</p>
        <button className="btn btn--primary btn--wide" onClick={() => setSetup(true)}>
          להתחיל היום
        </button>
      </section>
    )
  return <ResetActive r={r} update={(next) => save({ ...v, reset: next })} end={() => save({ ...v, reset: undefined })} />
}

function ResetSetup({ goals, onStart, onCancel }: { goals: string[]; onStart: (r: ResetPlan) => void; onCancel: () => void }) {
  const [step, setStep] = useState(0)
  const [targets, setTargets] = useState<string[]>(goals.some((g) => g.includes('פורנו')) ? ['פורנו'] : [])
  const [own, setOwn] = useState('')
  const [why, setWhy] = useState(['', '', ''])
  const [plan, setPlan] = useState('')
  const toggle = (t: string) => setTargets(targets.includes(t) ? targets.filter((x) => x !== t) : [...targets, t])
  const asks = ['למה אתה רוצה להפסיק?', 'ולמה זה חשוב לך?', 'ולמה זה באמת חשוב?']
  const hints = ['למשל: כדי להיות חד ומרוכז', 'למשל: כדי לבנות את העסק שלי', 'למשל: כדי להיות הגבר שאני רוצה להיות']
  return (
    <section className="reset reset--setup">
      <div className="cdots" aria-label={`שלב ${step + 1} מתוך 3`}>
        {[0, 1, 2].map((i) => (
          <i key={i} className={i <= step ? 'is-on' : ''} />
        ))}
      </div>
      {step === 0 && (
        <>
          <h2>ממה משתחררים?</h2>
          <p>אפשר לבחור יותר מאחד. זה נשאר מוצפן, רק אצלך.</p>
          <div className="mwhy">
            {[...new Set([...RESET_TARGETS, ...targets])].map((t) => (
              <button key={t} className={`chip ${targets.includes(t) ? 'is-on' : ''}`} onClick={() => toggle(t)} aria-pressed={targets.includes(t)}>
                {t}
              </button>
            ))}
          </div>
          <div className="reset__own">
            <input className="mfield" value={own} onChange={(e) => setOwn(e.target.value)} placeholder="משהו אחר, במילים שלך" />
            <button className="btn btn--ghost" disabled={!own.trim()} onClick={() => (setTargets([...targets, own.trim()]), setOwn(''))}>
              הוספה
            </button>
          </div>
          <button className="btn btn--primary btn--wide" disabled={!targets.length} onClick={() => setStep(1)}>
            הלאה
          </button>
        </>
      )}
      {step === 1 && (
        <>
          <h2>שלושת ה"למה"</h2>
          <p>כל תשובה היא השאלה הבאה. האחרונה תחזיק אותך ביום הקשה.</p>
          {asks.map((a, i) => (
            <label key={i} className="reset__why">
              <span>{a}</span>
              <input className="mfield" value={why[i]} disabled={i > 0 && !why[i - 1].trim()} onChange={(e) => setWhy(why.map((x, j) => (j === i ? e.target.value : x)))} placeholder={hints[i]} />
            </label>
          ))}
          <button className="btn btn--primary btn--wide" disabled={!why[2].trim()} onClick={() => setStep(2)}>
            הלאה
          </button>
        </>
      )}
      {step === 2 && (
        <>
          <h2>הרגע הכי קשה שלך</h2>
          <p>החלטה שנקבעה מראש עובדת הרבה יותר טוב מכוונה. משפט אחד: כש... אני...</p>
          <div className="mwhy">
            {['כשאני נכנס למיטה, הטלפון נשאר בסלון', 'כשמגיע דחף, אני קם ועושה עשרים שכיבות סמיכה', 'כשמשעמם לי, אני יוצא להליכה של עשר דקות'].map((x) => (
              <button key={x} className={`chip ${plan === x ? 'is-on' : ''}`} onClick={() => setPlan(x)}>
                {x}
              </button>
            ))}
          </div>
          <textarea rows={2} value={plan} onChange={(e) => setPlan(e.target.value)} placeholder="או במילים שלך" />
          <button className="btn btn--primary btn--wide" disabled={!plan.trim()} onClick={() => onStart({ start: dayKey(), targets, why: why.map((x) => x.trim()), plan: plan.trim(), days: {}, steps: [] })}>
            מתחילים את יום 1
          </button>
        </>
      )}
      <button className="btn btn--text btn--wide" onClick={onCancel}>
        לא עכשיו
      </button>
    </section>
  )
}

function ResetActive({ r, update, end }: { r: ResetPlan; update: (r: ResetPlan) => Promise<void>; end: () => Promise<void> }) {
  const today = dayKey()
  const yday = dayKey(addDays(new Date(), -1))
  const st = resetStats(r, today)
  const step = RESET_DAYS[st.day - 1]
  const week = Math.min(3, Math.floor((st.day - 1) / 7))
  const stepDone = r.steps.includes(st.day) || (step?.kind === 'why' && r.why.every(Boolean)) || (step?.kind === 'plan' && !!r.plan)
  const yOpen = yday >= r.start && st.day <= 31 && !r.targets.every((t) => r.days[yday]?.[t])
  const mark = async (day: string, t: string, val: 'clean' | 'slip') => {
    const next = { ...r, days: { ...r.days, [day]: { ...r.days[day], [t]: val } } }
    await update(next)
    if (r.targets.every((x) => next.days[day]?.[x])) {
      markResetChecked(day)
      if (day === today) toast(r.targets.every((x) => next.days[day][x] === 'clean') ? 'עוד יום נקי. הוא נשאר שלך' : 'נרשם. מחר לא מפספסים פעמיים')
    }
  }
  if (st.done)
    return (
      <section className="reset reset--done">
        <span className="reset__kicker">השלמת</span>
        <h2>30 יום</h2>
        <p>
          {st.clean} ימים נקיים מתוך 30. השיא: {st.best} ברצף. הרגל חדש מתייצב בממוצע אחרי 66 ימים, ואתה כבר בחצי החזק.
        </p>
        <Grid st={st} />
        <button className="btn btn--primary btn--wide" onClick={async () => (await update({ ...r, start: today, days: {}, steps: [] }), startReset(today), toast('עוד 30. ממשיכים'))}>
          עוד 30 יום
        </button>
        <button className="btn btn--text btn--wide" onClick={async () => (await end(), stopReset())}>
          לסגור את התוכנית
        </button>
      </section>
    )
  return (
    <section className="reset">
      <div className="reset__head">
        <span className="reset__kicker">30 יום חופשי · {RESET_WEEKS[week]}</span>
        <h2>
          יום {st.day} <small>מתוך 30</small>
        </h2>
      </div>
      <Grid st={st} />
      <ul className="cfacts mfacts reset__facts">
        <li>
          <strong>{st.clean}</strong>
          <span>ימים נקיים</span>
        </li>
        <li>
          <strong>{st.run}</strong>
          <span>ברצף עכשיו</span>
        </li>
        <li>
          <strong>{st.best}</strong>
          <span>השיא</span>
        </li>
      </ul>

      {st.afterSlip && st.todayState === 'open' && <p className="reset__note">אתמול הייתה מעידה. {st.clean} הימים הנקיים שלך לא נמחקים. היום לא מפספסים פעמיים, וזה כל מה שחשוב.</p>}

      <div className="reset__check">
        <h3>איך עבר היום?</h3>
        {r.targets.map((t) => (
          <Mark key={t} t={t} val={r.days[today]?.[t]} onMark={(v) => mark(today, t, v)} />
        ))}
        {yOpen && (
          <>
            <h3 className="reset__y">ואתמול?</h3>
            {r.targets.map((t) => (
              <Mark key={t} t={t} val={r.days[yday]?.[t]} onMark={(v) => mark(yday, t, v)} />
            ))}
          </>
        )}
      </div>

      {step && (
        <article className="reset__step">
          <span className="reset__kicker">הצעד של היום</span>
          <h3>{step.t}</h3>
          <p className="reset__stepwhy">{step.why}</p>
          <p className="reset__do">{step.do}</p>
          {step.kind === 'why' && r.why.every(Boolean) && (
            <ol className="reset__whys">
              {r.why.map((w, i) => (
                <li key={i}>{w}</li>
              ))}
            </ol>
          )}
          {step.kind === 'plan' && r.plan && <p className="reset__plan">{r.plan}</p>}
          <div className="reset__stepacts">
            {step.link && (
              <button className="btn btn--ghost" onClick={() => navigate(step.link!)}>
                לפתוח
              </button>
            )}
            <button className={`btn ${stepDone ? 'btn--ghost' : 'btn--primary'}`} disabled={stepDone} onClick={() => update({ ...r, steps: [...new Set([...r.steps, st.day])] }).then(() => toast('הצעד של היום בוצע'))}>
              {stepDone ? (
                <>
                  <IconCheck size={14} /> בוצע
                </>
              ) : (
                'עשיתי'
              )}
            </button>
          </div>
        </article>
      )}

      {r.why[2] && (
        <div className="reset__reason">
          <span>הסיבה שלך</span>
          <strong>{r.why[2]}</strong>
          {r.plan && <small>התוכנית שלך לרגע הקשה: {r.plan}</small>}
        </div>
      )}

      <button
        className="btn btn--text btn--wide"
        onClick={async () => {
          if (!confirm('לעצור את התוכנית? הסימונים שלה יימחקו.')) return
          await end()
          stopReset()
        }}
      >
        לעצור את התוכנית
      </button>
    </section>
  )
}

function Mark({ t, val, onMark }: { t: string; val?: 'clean' | 'slip'; onMark: (v: 'clean' | 'slip') => void }) {
  return (
    <div className="reset__mark">
      <span>{t}</span>
      <span className="mpair">
        <button className={`chip ${val === 'clean' ? 'is-on' : ''}`} aria-pressed={val === 'clean'} onClick={() => onMark('clean')}>
          נקי
        </button>
        <button className={`chip ${val === 'slip' ? 'is-on reset__slip' : ''}`} aria-pressed={val === 'slip'} onClick={() => onMark('slip')}>
          מעדתי
        </button>
      </span>
    </div>
  )
}

function Grid({ st }: { st: ReturnType<typeof resetStats> }) {
  return (
    <ol className="reset__grid" aria-label={`${st.clean} ימים נקיים מתוך 30`}>
      {st.grid.map((g) => (
        <li key={g.k} className={`is-${g.future ? 'future' : g.s} ${g.n === st.day && !st.done ? 'is-today' : ''}`} title={`יום ${g.n}`}>
          {g.n}
        </li>
      ))}
    </ol>
  )
}
