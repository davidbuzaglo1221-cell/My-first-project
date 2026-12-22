import { useEffect, useMemo, useRef, useState } from 'react'
import { onScroll as onViewScroll, scrollTo as viewTo, scrollY as viewY } from './lib/scroller'
import { UpNext } from './ui/UpNext'
import { Leaves } from './ui/Leaves'
import { bookById } from './content'
import { load, player, registerArtwork, usePlayer } from './engine/player'
import { evaluateAchievements } from './lib/insights'
import { parse, useHash } from './lib/router'
import { store, useStore } from './lib/store'
import { BookScreen } from './screens/Book'
import { CategoryScreen, Explore } from './screens/Explore'
import { Growth, PathScreen } from './screens/Growth'
import { Home } from './screens/Home'
import { LessonComplete } from './screens/LessonComplete'
import { Library } from './screens/Library'
import { NowPlaying } from './screens/NowPlaying'
import { Opening } from './screens/Opening'
import { DayPulse } from './screens/Today'
import { Onboarding } from './screens/Onboarding'
import { Checkin } from './screens/Checkin'
import { Coach } from './screens/Coach'
import { MasteryDiscipline, MasteryHub, MasteryScreen, MasterySleep, ScrollPause } from './screens/Mastery'
import { SpeechLab } from './screens/Speech'
import { More } from './screens/More'
import { navigate } from './lib/router'
import { healPush, syncReminders } from './lib/push'
import { remindersOf } from './lib/mastery'
import { Evening, Morning, Read, Tomorrow, maybeMorning } from './screens/Daybook'
import { Hub } from './screens/Hub'
import { TodayScreen } from './screens/Today'
import { JourneyScreen } from './screens/Journey'
import { StreakCelebration, StreakScreen } from './screens/Streak'
import { BodyScreen, HistoryScreen, WealthScreen } from './screens/Life'
import { Guard } from './ui/Guard'
import { useMotion } from './ui/Motion'
import { Drawer, MenuButton } from './ui/Drawer'
import { UrgeScreen } from './screens/Urge'
import { SituationScreen } from './screens/Situation'
import { Progress } from './screens/Progress'
import { Settings } from './screens/Settings'
import { Voices } from './screens/Voices'
import { Reader } from './screens/Reader'
import { Breathe, Freedom } from './screens/Freedom'
import { Notebook } from './screens/Notebook'
import { Quiz } from './screens/Quiz'
import { Ask } from './screens/Ask'
import { dueNow, chime } from './lib/remind'
import { MiniPlayer, TabBar } from './ui/Chrome'
import { bookHue, bookMotif, coverUrl, hasRealCover } from './ui/Cover'
import { coverPng } from './ui/coverArt'
import { Toast } from './ui/Kit'
import { showComplete, toast, useUI } from './ui/uiState'

registerArtwork((t) => {
  const b = t.bookId ? bookById[t.bookId] : undefined
  if (!b) return undefined
  // Lock screen and car: the real cover when we have it, else the designed jacket.
  return hasRealCover(b.id) ? Promise.resolve(new URL(coverUrl(b.id), location.href).href) : coverPng(b.id, bookMotif(b), bookHue(b))
})

/** A glass strip that settles under the status bar once a screen scrolls, so titles and cards never slide under the menu button. One listener; state flips only at the threshold. */
// Which photograph stands behind each part of the app (styles.css, v73).
const SCENES: Record<string, string> = {
  explore: 'cloister', category: 'cloister', library: 'cloister', book: 'cloister', path: 'cloister', read: 'cloister',
  notes: 'cloister', quiz: 'cloister', ask: 'cloister', texts: 'cloister', voices: 'cloister',
  growth: 'ivy', mastery: 'ivy', freedom: 'ivy', checkin: 'ivy', coach: 'ivy', pause: 'ivy', breathe: 'ivy', body: 'ivy', situation: 'ivy',
  progress: 'leaves', journey: 'leaves', streak: 'leaves', history: 'leaves', settings: 'leaves', more: 'leaves',
  morning: 'church', evening: 'church', tomorrow: 'church', hub: 'church', wealth: 'church',
}

function TopVeil({ hash }: { hash: string }) {
  const [on, setOn] = useState(false)
  useEffect(() => {
    let raf = 0
    const f = () => {
      cancelAnimationFrame(raf)
      raf = requestAnimationFrame(() => setOn(viewY() > 28))
    }
    f()
    const off = onViewScroll(f)
    return () => (off(), cancelAnimationFrame(raf))
  }, [hash])
  return <div className={`topveil ${on ? 'is-on' : ''}`} aria-hidden="true" />
}

export function App() {
  const hash = useHash()
  const route = useMemo(() => parse(hash), [hash])
  useEffect(() => { document.body.dataset.scene = SCENES[route.name] ?? 'eiffel' }, [route.name])
  const onboarded = useStore((s) => s.onboarded)
  // The opening plays once per launch (and always before the very first visit).
  const [opened, setOpened] = useState(() => {
    try {
      return sessionStorage.getItem('hasifria:opened') === '1'
    } catch {
      return false
    }
  })
  const enter = () => {
    try {
      sessionStorage.setItem('hasifria:opened', '1')
    } catch {
      /* private mode: the opening simply shows again next time */
    }
    setOpened(true)
    if (maybeMorning()) navigate('/morning')
  }
  // Already inside (the opening was passed this session): the first open of a morning still lands on the morning screen.
  useEffect(() => {
    if (opened && location.hash.replace(/^#\/?/, '') === '' && maybeMorning()) navigate('/morning')
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const ui = useUI()
  const p = usePlayer()
  const main = useRef<HTMLElement>(null)
  useMotion(hash)

  // Reminders: hand the sender the current list on every open (it changes with each task edit too).
  useEffect(() => {
    // ...and again after anything changes (a meditation, a chapter, a habit), so check-ins only mention what is still open.
    let t: ReturnType<typeof setTimeout> | undefined
    const sync = () => {
      clearTimeout(t)
      t = setTimeout(() => syncReminders(remindersOf(store.get())), 2500)
    }
    const open = () => healPush().finally(sync)
    open()
    const off = store.subscribe(sync)
    const vis = () => document.visibilityState === 'visible' && open()
    document.addEventListener('visibilitychange', vis)
    return () => {
      off()
      clearTimeout(t)
      document.removeEventListener('visibilitychange', vis)
    }
  }, [])

  // New route: start at the top, and move focus for screen readers.
  useEffect(() => {
    viewTo(0)
    main.current?.focus({ preventScroll: true })
  }, [hash])

  // Resume exactly where you stopped: restore the last track, paused, after a reload.
  useEffect(() => {
    const last = store.get().lastTrack
    if (onboarded && last && !player.get().track) load(last)
  }, [onboarded])

  // A lesson ended: offer the exercise.
  useEffect(() => {
    if (p.endedId && p.track?.kind === 'lesson' && !store.get().settings.autoContinue) showComplete(p.endedId)
  }, [p.endedId, p.track?.kind])

  // Unlock achievements whenever state changes.
  useEffect(() => {
    const check = () => {
        const fresh = evaluateAchievements(store.get())
        if (!fresh.length) return
        const now = Date.now()
        store.set((s) => ({ achievements: { ...s.achievements, ...Object.fromEntries(fresh.map((a) => [a.id, now])) } }), { immediate: true })
        toast(`הישג חדש: ${fresh[0].title}`)
    }
    check()
    return store.subscribe(check)
  }, [])

  // Reminders ring while the app is open (the calendar export covers the rest).
  useEffect(() => {
    let last = ''
    const t = setInterval(() => {
      const d = new Date()
      const stamp = `${d.getHours()}:${d.getMinutes()}`
      if (stamp === last) return
      last = stamp
      const r = (store.get().reminders ?? []).find((x) => dueNow(x, d))
      if (r) (chime(), toast(`⏰ ${r.text}`))
    }, 15000)
    return () => clearInterval(t)
  }, [])


  let screen
  switch (route.name) {
    case 'home':
      screen = <Home />
      break
    case 'explore':
      screen = <Explore />
      break
    case 'category':
      screen = <CategoryScreen id={route.id} />
      break
    case 'library':
      screen = <Library />
      break
    case 'growth':
      screen = <Growth />
      break
    case 'progress':
      screen = <Progress />
      break
    case 'book':
      screen = <BookScreen id={route.id} />
      break
    case 'path':
      screen = <PathScreen id={route.id} />
      break
    case 'settings':
      screen = <Settings />
      break
    case 'voices':
      screen = <Voices />
      break
    case 'read':
      screen = <Reader id={route.id} />
      break
    case 'freedom':
      screen = <Freedom />
      break
    case 'breathe':
      screen = <Breathe id={route.id} />
      break
    case 'notes':
      screen = <Notebook tab={route.tab} />
      break
    case 'quiz':
      screen = <Quiz bookId={route.id} lessonId={route.lesson} />
      break
    case 'ask':
      screen = <Ask bookId={route.id} />
      break
    case 'checkin':
      screen = <Checkin />
      break
    case 'mastery':
      screen =
        route.sub === 'day' ? <TodayScreen /> : route.sub === 'sleep' ? <MasterySleep /> : route.sub === 'screen' ? <MasteryScreen /> : route.sub === 'urge' ? <UrgeScreen /> : route.sub === 'discipline' ? <MasteryDiscipline /> : route.sub === 'speech' ? <SpeechLab /> : <MasteryHub />
      break
    case 'more':
      screen = <More />
      break
    case 'morning':
      screen = <Morning />
      break
    case 'evening':
      screen = <Evening />
      break
    case 'tomorrow':
      screen = <Tomorrow />
      break
    case 'hub':
      screen = <Hub />
      break
    case 'streak':
      screen = <StreakScreen />
      break
    case 'journey':
      screen = <JourneyScreen />
      break
    case 'body':
      screen = <BodyScreen />
      break
    case 'wealth':
      screen = <WealthScreen />
      break
    case 'history':
      screen = <HistoryScreen />
      break
    case 'texts':
      screen = <Read />
      break
    case 'pause':
      screen = <ScrollPause app={route.app} />
      break
    case 'coach':
      screen = <Coach session={route.session} />
      break
    case 'situation':
      screen = <SituationScreen id={route.id} />
      break
  }

  return (
    <div className={`app ${p.track ? 'has-mini' : ''} ${ui.playerOpen ? 'player-open' : ''} ${route.name === 'read' ? 'is-reading' : ''} ${route.name === 'breathe' ? 'is-breathing' : ''}`}>
      <Leaves />
      <main ref={main} tabIndex={-1} key={hash} className="view" inert={ui.playerOpen || ui.menuOpen || undefined}>
        <Guard resetKey={hash}>{screen}</Guard>
      </main>
      {opened && onboarded && !['home', 'read', 'breathe', 'explore', 'library'].includes(route.name) && <TopVeil hash={hash} />}
      {opened && onboarded && !ui.playerOpen && route.name !== 'breathe' && <MenuButton hash={hash} />}
      <div className="dock" inert={ui.playerOpen || ui.menuOpen || undefined}>
        <MiniPlayer />
        <TabBar route={route} />
      </div>
      <Drawer route={route} />
      {opened && <StreakCelebration />}
      {opened && onboarded && <DayPulse />}
      <NowPlaying />
      <LessonComplete />
      <UpNext />
      {ui.toast && <Toast text={ui.toast} onDone={() => toast(undefined)} />}
      {opened && !onboarded && <Onboarding />}
      {!opened && <Opening onEnter={enter} />}
    </div>
  )
}
