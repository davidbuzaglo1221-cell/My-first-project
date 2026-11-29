/**
 * The journey map: the seven curated paths, in the order a person grows (calm first, building last),
 * laid end to end. Every stage is a real chapter; it counts as done when the chapter was heard or read to the end.
 */
import { curatedPaths, lessonIndex } from '../content'
import type { AppState } from './store'

export const LEVEL_ORDER = ['path-calm', 'path-discipline', 'path-confidence', 'path-persuasion', 'path-leader', 'path-wealth', 'path-builder']
const PHOTO: Record<string, { img: string; pos?: string }> = {
  'path-calm': { img: 'calm', pos: '50% 62%' },
  'path-discipline': { img: 'discipline' },
  'path-confidence': { img: 'confidence' },
  'path-persuasion': { img: 'communication' },
  'path-leader': { img: 'leadership' },
  'path-wealth': { img: 'city' },
  'path-builder': { img: 'business' },
}
export interface Stage {
  id: string
  n: number
  title: string
  book: string
  done: boolean
  state: 'done' | 'current' | 'locked'
}
export interface Level {
  id: string
  n: number
  title: string
  subtitle: string
  img: string
  pos?: string
  stages: Stage[]
  done: number
  complete: boolean
}

export const stageDone = (s: AppState, id: string) => !!s.progress[id]?.done || !!s.readDone?.[id]

export function journey(s: AppState) {
  let n = 0
  let current: Stage | undefined
  const levels: Level[] = LEVEL_ORDER.map((pid, li) => {
    const p = curatedPaths.find((x) => x.id === pid)!
    const stages = p.lessonIds
      .filter((id) => lessonIndex[id])
      .map<Stage>((id) => {
        const ref = lessonIndex[id]
        const done = stageDone(s, id)
        const st: Stage = { id, n: ++n, title: ref.lesson.title, book: ref.book.title, done, state: done ? 'done' : current ? 'locked' : 'current' }
        if (!done && !current) current = st
        return st
      })
    const done = stages.filter((x) => x.done).length
    return { id: pid, n: li + 1, title: p.title, subtitle: p.subtitle, ...PHOTO[pid], stages, done, complete: done === stages.length }
  })
  const total = n
  const doneAll = levels.reduce((a, l) => a + l.done, 0)
  const level = (levels.find((l) => !l.complete) ?? levels[levels.length - 1]).n
  return { levels, current, total, done: doneAll, level, badges: levels.filter((l) => l.complete).length }
}
