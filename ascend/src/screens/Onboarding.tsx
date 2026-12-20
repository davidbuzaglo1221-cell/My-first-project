import { useEffect, useState } from 'react'
import { scrollTo as viewTo } from '../lib/scroller'
import { categories, lessonIndex } from '../content'
import type { CategoryId } from '../content/types'
import { haptic } from '../lib/haptics'
import { personalPath } from '../lib/insights'
import { navigate } from '../lib/router'
import { store, useStore } from '../lib/store'
import { AreaIcon, IconChevron } from '../ui/Icons'

/**
 * The first walk into the app, after the opening. Eight short steps, one question each; every answer is saved the
 * moment it is given, so leaving halfway and coming back resumes where you stopped. Only the areas are required.
 */
const STEP_KEY = 'ascend:onb-step'
const PACES = [
  { id: 'light', name: 'קליל', line: 'פרק אחד ו־5 דקות ביום. לימים עמוסים.', ch: 1, min: 5 },
  { id: 'steady', name: 'יציב', line: 'שלושה פרקים ו־10 דקות ביום. הקצב שרוב האנשים מחזיקים.', ch: 3, min: 10 },
  { id: 'deep', name: 'עמוק', line: 'חמישה פרקים ו־20 דקות ביום. למי שרוצה לזוז מהר.', ch: 5, min: 20 },
] as const
const LAST = 7

export function Onboarding() {
  const s = useStore((x) => x)
  const [step, setStep] = useState(() => Math.min(LAST, Number(localStorage.getItem(STEP_KEY)) || 0))
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd')
  const [goal, setGoal] = useState(s.coach?.goal?.text ?? '')
  useEffect(() => localStorage.setItem(STEP_KEY, String(step)), [step])

  const go = (n: number) => {
    haptic(8)
    setDir(n > step ? 'fwd' : 'back')
    setStep(n)
    viewTo(0)
  }
  const next = () => go(step + 1)
  const toggleArea = (id: CategoryId) =>
    store.set((x) => {
      const on = x.goals.includes(id)
      if (!on && x.goals.length >= 3) return {}
      return { goals: on ? x.goals.filter((g) => g !== id) : [...x.goals, id] }
    }, { immediate: true })
  const rate = (id: CategoryId, v: number) => store.set((x) => ({ assessment: { ...x.assessment, [id]: v }, initialAssessment: { ...x.initialAssessment, [id]: v } }), { immediate: true })
  const saveGoal = () => {
    const text = goal.trim()
    store.set((x) => ({ coach: { ...x.coach, goal: text ? { text, area: x.goals[0], at: Date.now() } : undefined } }), { immediate: true })
  }
  const pace = PACES.find((p) => p.ch === (s.chapterGoal ?? 3) && p.min === s.dailyGoalMin)
  const finish = () => {
    haptic([12, 60, 12, 60, 30])
    store.set((x) => ({ onboarded: true, activePathId: 'personal', chapterGoal: x.chapterGoal ?? 3 }), { immediate: true })
    localStorage.removeItem(STEP_KEY)
    navigate('/')
  }

  const areas = categories.filter((c) => s.goals.includes(c.id))
  const path = personalPath(s)
  const first = path.lessonIds.slice(0, 3).map((id) => lessonIndex[id]).filter(Boolean)
  const optional = step === 1 || step === 3 || step === 4

  return (
    <div className="onb" dir="rtl">
      <header className="onb__top">
        {step > 0 && step < LAST ? (
          <button className="icon-btn onb__back" onClick={() => go(step - 1)} aria-label="לשלב הקודם">
            <IconChevron size={18} className="onb__backi" />
          </button>
        ) : (
          <span className="onb__back" />
        )}
        <div className="onb__meter" role="progressbar" aria-valuemin={1} aria-valuemax={LAST + 1} aria-valuenow={step + 1} aria-label={`שלב ${step + 1} מתוך ${LAST + 1}`}>
          {Array.from({ length: LAST + 1 }, (_, i) => (
            <i key={i} className={i <= step ? 'is-on' : ''} />
          ))}
        </div>
        {optional ? (
          <button className="onb__skip" onClick={next}>
            דילוג
          </button>
        ) : (
          <span className="onb__skip" />
        )}
      </header>

      <main key={step} className={`onb__step is-${dir}`}>
        {step === 0 && (
          <>
            <h1 className="onb__title">מסע אישי, יום אחד בכל פעם.</h1>
            <p className="onb__lead">כל יום שלושה דברים קטנים. ככה בונים אדם אחר בלי לשבור את החיים.</p>
            <ol className="onb__promise">
              <li>
                <strong>לומדים</strong>
                <span>פרק קצר מספר שמשנה אנשים, בהאזנה או בקריאה.</span>
              </li>
              <li>
                <strong>עושים</strong>
                <span>משימת משמעת אחת שמותחת אותך קצת מעבר לנוח.</span>
              </li>
              <li>
                <strong>סוגרים את היום</strong>
                <span>רואים את הרצף גדל, ואת עצמך זז קדימה.</span>
              </li>
            </ol>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="onb__title">איך לקרוא לך?</h1>
            <p className="onb__lead">השם יופיע רק אצלך, במכשיר הזה.</p>
            <input
              className="onb__input"
              value={s.name}
              onChange={(e) => store.set({ name: e.target.value })}
              onKeyDown={(e) => e.key === 'Enter' && next()}
              placeholder="שם פרטי"
              autoComplete="given-name"
              maxLength={30}
              aria-label="שם פרטי"
            />
          </>
        )}

        {step === 2 && (
          <>
            <h1 className="onb__title">{s.name ? `${s.name}, במה` : 'במה'} אתה רוצה לגדול?</h1>
            <p className="onb__lead">בחר עד שלושה תחומים. מהם נבנה המסלול שלך, ואפשר לשנות אותם בכל רגע.</p>
            <div className="onb__areas">
              {categories.map((c) => {
                const on = s.goals.includes(c.id)
                return (
                  <button key={c.id} className={`onb__area ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => toggleArea(c.id)} disabled={!on && s.goals.length >= 3}>
                    <span className="onb__ic"><AreaIcon id={c.id} size={22} /></span>
                    <span className="onb__txt">
                      <strong>{c.short}</strong>
                      <span>{c.promise}</span>
                    </span>
                  </button>
                )
              })}
            </div>
          </>
        )}

        {step === 3 && (
          <>
            <h1 className="onb__title">איפה אתה עומד היום?</h1>
            <p className="onb__lead">מאחת עד חמש, בכנות. זו נקודת ההתחלה שאליה תשווה את עצמך בעוד חודש.</p>
            <div className="onb__rates">
              {areas.map((c) => (
                <div key={c.id} className="onb__rate">
                  <span>{c.short}</span>
                  <div className="onb__dots" role="radiogroup" aria-label={c.short}>
                    {[1, 2, 3, 4, 5].map((v) => (
                      <button key={v} role="radio" aria-checked={(s.assessment[c.id] ?? 0) === v} className={(s.assessment[c.id] ?? 0) >= v ? 'is-on' : ''} onClick={() => rate(c.id, v)} aria-label={String(v)}>
                        {v}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}

        {step === 4 && (
          <>
            <h1 className="onb__title">דבר אחד שתרצה לשנות.</h1>
            <p className="onb__lead">משפט אחד, בשפה שלך. העוזר האישי יחזור אליו ויעזור לך להתקדם בו.</p>
            <textarea className="onb__input onb__area-text" value={goal} onChange={(e) => setGoal(e.target.value)} onBlur={saveGoal} placeholder="למשל: לקום מוקדם ולהתאמן שלוש פעמים בשבוע" rows={3} maxLength={160} aria-label="המטרה שלך" />
          </>
        )}

        {step === 5 && (
          <>
            <h1 className="onb__title">באיזה קצב?</h1>
            <p className="onb__lead">היום נסגר כשמסיימים את הפרקים. עדיף קצב שתחזיק בו גם בשבוע קשה.</p>
            <div className="onb__paces">
              {PACES.map((p) => {
                const on = pace?.id === p.id
                return (
                  <button key={p.id} className={`onb__pace ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={() => (haptic(8), store.set({ chapterGoal: p.ch, dailyGoalMin: p.min }, { immediate: true }))}>
                    <strong>{p.name}</strong>
                    <span>{p.line}</span>
                  </button>
                )
              })}
            </div>
          </>
        )}

        {step === 6 && (
          <>
            <h1 className="onb__title">המסלול שלך מוכן.</h1>
            <p className="onb__lead">{path.description}</p>
            <div className="onb__summary">
              <div>
                <small>תחומים</small>
                <strong>{areas.map((c) => c.short).join(' · ')}</strong>
              </div>
              <div>
                <small>קצב</small>
                <strong>{pace ? `${pace.name} · ${pace.ch} פרקים ביום` : `${s.chapterGoal ?? 3} פרקים ביום`}</strong>
              </div>
              {s.coach?.goal?.text && (
                <div>
                  <small>המטרה</small>
                  <strong>{s.coach.goal.text}</strong>
                </div>
              )}
            </div>
            <h2 className="onb__h2">הצעדים הראשונים</h2>
            <ol className="onb__path">
              {first.map((r) => (
                <li key={r.lesson.id}>
                  <strong>{r.lesson.title}</strong>
                  <span>{r.book.title}</span>
                </li>
              ))}
            </ol>
          </>
        )}

        {step === 7 && (
          <div className="onb__finale">
            <img className="onb__mark" src="mark.webp" alt="" width={160} height={160} />
            <h1 className="onb__title">{s.name ? `${s.name}, היום הראשון מתחיל.` : 'היום הראשון מתחיל.'}</h1>
            <p className="onb__lead">פרק אחד, משימה אחת, והיום שלך סגור. מחר תמצא כאן את הצעד הבא.</p>
          </div>
        )}
      </main>

      <footer className="onb__foot">
        {step < LAST ? (
          <button
            className="btn btn--primary btn--wide"
            disabled={(step === 2 && s.goals.length === 0) || (step === 5 && !pace)}
            onClick={() => {
              if (step === 4) saveGoal()
              next()
            }}
          >
            {step === 0 ? 'בוא נתחיל' : step === 6 ? 'זה המסלול שלי' : 'המשך'}
          </button>
        ) : (
          <button className="btn btn--primary btn--wide" onClick={finish}>
            להיכנס למסע
          </button>
        )}
        {step === 2 && s.goals.length === 0 && <p className="onb__hint">בחר לפחות תחום אחד כדי להמשיך.</p>}
        {step === 5 && !pace && <p className="onb__hint">בחר קצב כדי להמשיך.</p>}
      </footer>
    </div>
  )
}
