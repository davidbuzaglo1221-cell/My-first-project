import { useRef, useState } from 'react'
import { categories } from '../content'
import type { CategoryId } from '../content/types'
import { navigate } from '../lib/router'
import { store, updateSettings, useStore, type AppState } from '../lib/store'
import { chapterGoal } from '../lib/daily'
import { IconAscend, IconAward, IconBook, IconChevron, IconFlame, IconHeadphones, IconHeart, IconPen } from '../ui/Icons'
import { completedIds } from '../lib/insights'
import { streakOf } from '../lib/streak'
import { Segmented } from '../ui/Kit'
import { toast } from '../ui/uiState'
import { PushSheet, ReminderSheet } from '../ui/Daily'

/** Your own things, one tap each. The self-assessment lives in "מטרות והרגלים". */
const MINE = [
  { t: 'היומן האישי', d: 'המחברת, מה שחשוב לזכור', to: '/notes', I: IconPen },
  { t: 'מטרות והרגלים', d: 'התחומים שלך והערכה עצמית', to: '/growth', I: IconAscend },
  { t: 'מצב רוח', d: 'איך הרגשת לאורך הימים', to: '/checkin', I: IconHeart },
  { t: 'ההאזנות והקבצים שלי', d: 'מה ששמרת והורדת', to: '/library', I: IconHeadphones },
]

// Every photo behind the app and every leaf in the wind, as their CC licences ask (v73).
const PHOTO_CREDITS = [
  { what: 'מגדל אייפל בלילה', author: 'Suicasmo', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Eiffel_Tower_at_night_20071222-2.jpg' },
  { what: 'קלויסטר מנזר צוֶוטל', author: 'Uoaei1', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Stift_Zwettl_Kreuzgang_Nordfl%C3%BCgel_02.JPG' },
  { what: 'גפן אדומה על אבן, סן-ליזייה', author: 'Olybrius', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Saint-Lizier_-_Rue_du_Pont_du_Baup_-_20241107_(1).jpg' },
  { what: 'עלים שנשרו', author: 'পাপৰি বৰা', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:Fallen_Leaves_4.jpg' },
  { what: 'כנסיית סנט ויקטור בערפל', author: 'Dietmar Rabich', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:D%C3%BClmen,_St.-Viktor-Kirche_--_2015_--_9906.jpg' },
  { what: 'עלה שקמה', author: 'Ninjatacoshell', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Autumn_American_Sycamore_Leaf.jpg' },
  { what: 'עלה ערמון הסוסים', author: 'Ninjatacoshell', license: 'CC BY-SA 3.0', url: 'https://commons.wikimedia.org/wiki/File:Autumn_Horse_Chestnut_Leaf.jpg' },
  { what: 'עלה דולב', author: 'Lmbuga', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:2025_Platanus_x_hispanica_._Alameda_de_Santiago_de_Compostela_2.jpg' },
  { what: 'עלה אדר', author: 'Bärbel Miemietz', license: 'CC BY-SA 4.0', url: 'https://commons.wikimedia.org/wiki/File:2021-10-09_Ahornblatt.JPG' },
]

export function Settings() {
  const s = useStore((x) => x)
  const file = useRef<HTMLInputElement>(null)
  const [confirmReset, setConfirmReset] = useState(false)
  const [remind, setRemind] = useState(false)
  const [push, setPush] = useState(false)
  // A level is five finished chapters: a small, near goal that always shows (the goal-gradient effect).
  const PER = 5
  const done = completedIds(s).length
  const lv = Math.floor(done / PER) + 1

  function exportData() {
    const blob = new Blob([JSON.stringify(store.get(), null, 2)], { type: 'application/json' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `ascend-backup-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
  }

  async function importData(f?: File) {
    if (!f) return
    try {
      const data = JSON.parse(await f.text()) as AppState
      if (data.v !== 1 || typeof data.progress !== 'object') throw new Error('bad')
      store.replace(data)
      toast('הגיבוי שוחזר')
    } catch {
      toast('הקובץ הזה לא נראה כמו גיבוי של המסע שלי.')
    }
  }

  return (
    <div className="screen settings">
      <header className="profile">
        <h1 className="profile__h">אני</h1>
        <span className="profile__avatar" aria-hidden="true">{s.name ? s.name.trim()[0] : <IconAscend size={34} />}</span>
        <strong className="profile__name">{s.name || 'הפרופיל שלך'}</strong>
        <span className="profile__level">רמה {lv}</span>
        <div className="profile__bar" role="progressbar" aria-valuemin={0} aria-valuemax={PER} aria-valuenow={done % PER} aria-label={`עוד ${PER - (done % PER)} פרקים לרמה ${lv + 1}`}>
          <i style={{ width: `${((done % PER) / PER) * 100}%` }} />
        </div>
        <small className="profile__next">עוד {PER - (done % PER)} פרקים לרמה {lv + 1}</small>
        <div className="hstats" role="list">
          <span role="listitem" className="hstat"><IconFlame size={20} /><strong>{streakOf(s).count}</strong><small>ימים ברצף</small></span>
          <span role="listitem" className="hstat"><IconBook size={20} /><strong>{done}</strong><small>פרקים</small></span>
          <span role="listitem" className="hstat"><IconAward size={20} /><strong>{Object.keys(s.achievements).length}</strong><small>הישגים</small></span>
        </div>
      </header>

      <section className="group">
        <h2 className="group__title">שלי</h2>
        <nav className="melinks" aria-label="שלי">
          {MINE.map((m) => (
            <button key={m.to} onClick={() => navigate(m.to)}>
              <span className="melinks__ic"><m.I size={20} /></span>
              <strong>{m.t}</strong>
              <small>{m.d}</small>
              <IconChevron size={16} className="chev" />
            </button>
          ))}
        </nav>
      </section>

      <section className="group">
        <h2 className="group__title">אתה</h2>
        <label className="field">
          <span>איך לקרוא לך</span>
          <input value={s.name} onChange={(e) => store.set({ name: e.target.value })} placeholder="שם פרטי" />
        </label>
        <div className="field">
          <span>כמה פרקים ביום</span>
          <Segmented
            label="פרקים ביום"
            value={String(chapterGoal(s))}
            onChange={(v) => store.set({ chapterGoal: Number(v) }, { immediate: true })}
            options={['1', '2', '3', '4', '5'].map((m) => ({ id: m, label: m }))}
          />
          <small className="field__note">היום לא נסגר עד שסיימת אותם. אם חסר, תקבל תזכורת אחר הצהריים ובערב.</small>
        </div>
        <div className="field">
          <span>יעד האזנה יומי</span>
          <Segmented
            label="יעד יומי"
            value={String(s.dailyGoalMin)}
            onChange={(v) => store.set({ dailyGoalMin: Number(v) }, { immediate: true })}
            options={['5', '10', '15', '20', '30'].map((m) => ({ id: m, label: `${m} דק׳` }))}
          />
        </div>
        <div className="field">
          <span>המטרות שלך</span>
          <div className="chips">
            {categories.map((c) => {
              const on = s.goals.includes(c.id)
              return (
                <button
                  key={c.id}
                  className={`chip ${on ? 'is-on' : ''}`}
                  aria-pressed={on}
                  onClick={() => store.set((x) => ({ goals: on ? x.goals.filter((g) => g !== c.id) : [...x.goals, c.id as CategoryId] }), { immediate: true })}
                >
                  {c.short}
                </button>
              )
            })}
          </div>
        </div>
      </section>

      <section className="group">
        <h2 className="group__title">התראות</h2>
        <button className="btn btn--primary btn--wide" onClick={() => setPush(true)}>
          {s.push?.on ? `פעיל · ${s.push.hours.map((h) => `${h}:00`).join(' ו־')}. לשנות שעות` : 'הפעל התראות מהאפליקציה'}
        </button>
        <PushSheet open={push} onClose={() => setPush(false)} />
        <button className="btn btn--ghost btn--wide" onClick={() => setRemind(true)}>
          {s.daily?.remindAt ? `גם ביומן: ${s.daily.remindAt}. לשנות שעה` : 'גיבוי: תזכורת גם ביומן'}
        </button>
        <ReminderSheet open={remind} onClose={() => setRemind(false)} />
      </section>

      <section className="group">
        <h2 className="group__title">קריינות</h2>
        <button className="btn btn--ghost btn--wide" onClick={() => navigate('/voices')}>
          האזן ובחר קריין
        </button>
        <div className="field">
          <span>דילוג קדימה ואחורה</span>
          <Segmented label="דילוג" value={String(s.settings.skip)} onChange={(v) => updateSettings({ skip: Number(v) })} options={['10', '15', '30'].map((m) => ({ id: m, label: `${m} שנ׳` }))} />
        </div>
        <label className="toggle">
          <span>
            המשך אוטומטי לפרק הבא
            <small>כבוי כברירת מחדל, כדי שיהיה רגע לתרגיל</small>
          </span>
          <input type="checkbox" checked={s.settings.autoContinue} onChange={(e) => updateSettings({ autoContinue: e.target.checked })} />
          <i aria-hidden="true" />
        </label>
      </section>


      <section className="group">
        <h2 className="group__title">קרדיטים</h2>
        <p className="credits">
          צילומים: Unsplash, ברישיון Unsplash. מוזיקה במדיטציות ובתוכנית: "Dreams Become Real" מאת Kevin MacLeod (incompetech.com), ברישיון Creative Commons Attribution 4.0. המדיטציה "מהישרדות לחופש" בקולה של דנית (ElevenLabs).
        </p>
        <p className="credits">צילומי הרקע והעלים, מ-Wikimedia Commons, מעובדים (חיתוך, הכהיה וגוון חם; העלים נגזרו מהרקע):</p>
        <ul className="credits credits--list">
          {PHOTO_CREDITS.map((c) => (
            <li key={c.url}>
              {c.what}: <a href={c.url} target="_blank" rel="noreferrer">{c.author}</a>, {c.license}
            </li>
          ))}
        </ul>
      </section>

      <section className="group">
        <h2 className="group__title">הנתונים שלך</h2>
        <p className="group__note">ההתקדמות נשמרת במכשיר הזה בלבד. שמור גיבוי מדי פעם כדי לא לאבד אותה.</p>
        <div className="row">
          <button className="btn btn--ghost" onClick={exportData}>
            שמור גיבוי לקובץ
          </button>
          <button className="btn btn--ghost" onClick={() => file.current?.click()}>
            שחזר מגיבוי
          </button>
          <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => importData(e.target.files?.[0])} />
        </div>
        {confirmReset ? (
          <div className="row">
            <button className="btn btn--danger" onClick={() => (store.reset(), navigate('/'), toast('הנתונים נמחקו'))}>
              כן, מחק הכל
            </button>
            <button className="btn btn--quiet" onClick={() => setConfirmReset(false)}>
              ביטול
            </button>
          </div>
        ) : (
          <button className="link link--danger" onClick={() => setConfirmReset(true)}>
            מחיקת כל הנתונים
          </button>
        )}
      </section>

      <section className="group about">
        <IconAscend size={28} />
        <p>
          <strong>המסע שלי</strong> הוא הבית של הספרים הגדולים על צמיחה אישית. כל ספר מוסבר לעומק, פרק אחר פרק, רק העיקר, בניסוח מקורי. זה אינו תרגום מילולי של הספרים. הקריינות מוקלטת מראש בעברית, ואפשר גם להוסיף קבצי אודיו משלך.
        </p>
      </section>
    </div>
  )
}
