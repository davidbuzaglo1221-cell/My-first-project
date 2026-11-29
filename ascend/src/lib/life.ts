/**
 * Body and money: what you actually did, logged by you. Every number on these screens comes from here.
 */
import { dayKey } from './dates'
import { store, uid, type AppState } from './store'

export type WorkoutKind = 'strength' | 'cardio' | 'mobility' | 'sport' | 'walk'
export const WORKOUT_KINDS: { id: WorkoutKind; label: string }[] = [
  { id: 'strength', label: 'כוח' },
  { id: 'cardio', label: 'סיבולת' },
  { id: 'sport', label: 'ספורט' },
  { id: 'walk', label: 'הליכה' },
  { id: 'mobility', label: 'גמישות' },
]
export interface Workout {
  id: string
  at: number
  day: string
  kind: WorkoutKind
  min: number
  effort: number
}
export interface Body {
  workouts?: Workout[]
  /** Energy 1–5, per day. */
  energy?: Record<string, number>
  /** Glasses of water, per day. */
  water?: Record<string, number>
  /** Workouts a week you are aiming for. */
  weekly?: number
}

export type MoveKind = 'save' | 'sale' | 'learn'
export interface Move {
  id: string
  at: number
  kind: MoveKind
  amount: number
  note?: string
}
export interface Money {
  goal?: { title: string; target: number }
  monthly?: number
  moves?: Move[]
}

const DAY = 86400000
export const body = (s: AppState): Body => s.body ?? {}
export const money = (s: AppState): Money => s.money ?? {}
const setBody = (fn: (b: Body) => Body) => store.set((s) => ({ body: fn(s.body ?? {}) }), { immediate: true })
const setMoney = (fn: (m: Money) => Money) => store.set((s) => ({ money: fn(s.money ?? {}) }), { immediate: true })

/** Monday-free week: the last seven days, oldest first, as day keys. */
export const last7 = (now = Date.now()) => Array.from({ length: 7 }, (_, i) => dayKey(new Date(now - (6 - i) * DAY)))

export function logWorkout(kind: WorkoutKind, min: number, effort: number, now = Date.now()) {
  setBody((b) => ({ ...b, workouts: [...(b.workouts ?? []), { id: uid(), at: now, day: dayKey(new Date(now)), kind, min, effort }] }))
}
export const removeWorkout = (id: string) => setBody((b) => ({ ...b, workouts: (b.workouts ?? []).filter((w) => w.id !== id) }))
export const setEnergy = (v: number, day = dayKey()) => setBody((b) => ({ ...b, energy: { ...b.energy, [day]: v } }))
export const addWater = (d: number, day = dayKey()) => setBody((b) => ({ ...b, water: { ...b.water, [day]: Math.max(0, (b.water?.[day] ?? 0) + d) } }))
export const setWeekly = (n: number) => setBody((b) => ({ ...b, weekly: n }))

export function bodyStats(s: AppState, now = Date.now()) {
  const b = body(s)
  const week = last7(now)
  const ws = (b.workouts ?? []).filter((w) => week.includes(w.day))
  const goal = b.weekly ?? 3
  const energy = week.map((d) => b.energy?.[d]).filter((x): x is number => !!x)
  // Weeks in a row (7-day blocks back from today) that met the goal.
  let streak = 0
  for (let k = 0; k < 52; k++) {
    const days = last7(now - k * 7 * DAY)
    const n = (b.workouts ?? []).filter((w) => days.includes(w.day)).length
    if (n >= goal) streak++
    else if (k > 0 || n > 0) break
    else continue
  }
  return {
    week,
    goal,
    count: ws.length,
    minutes: ws.reduce((a, w) => a + w.min, 0),
    trainedOn: new Set(ws.map((w) => w.day)),
    energyAvg: energy.length ? energy.reduce((a, x) => a + x, 0) / energy.length : undefined,
    energyDays: week.map((d) => b.energy?.[d] ?? 0),
    streak,
    total: (b.workouts ?? []).length,
  }
}

export function logMove(kind: MoveKind, amount: number, note?: string, now = Date.now()) {
  setMoney((m) => ({ ...m, moves: [...(m.moves ?? []), { id: uid(), at: now, kind, amount, note: note?.trim() || undefined }] }))
}
export const removeMove = (id: string) => setMoney((m) => ({ ...m, moves: (m.moves ?? []).filter((x) => x.id !== id) }))
export const setGoal = (title: string, target: number) => setMoney((m) => ({ ...m, goal: { title: title.trim(), target } }))
export const setMonthly = (n: number) => setMoney((m) => ({ ...m, monthly: n }))

export function moneyStats(s: AppState, now = Date.now()) {
  const m = money(s)
  const d = new Date(now)
  const monthStart = new Date(d.getFullYear(), d.getMonth(), 1).getTime()
  const moves = m.moves ?? []
  const sum = (k: MoveKind, from = 0) => moves.filter((x) => x.kind === k && x.at >= from).reduce((a, x) => a + x.amount, 0)
  const saved = sum('save')
  return {
    saved,
    savedMonth: sum('save', monthStart),
    salesMonth: moves.filter((x) => x.kind === 'sale' && x.at >= monthStart).length,
    salesAmountMonth: sum('sale', monthStart),
    learnMonth: moves.filter((x) => x.kind === 'learn' && x.at >= monthStart).length,
    goalPct: m.goal?.target ? Math.min(1, saved / m.goal.target) : undefined,
    monthlyPct: m.monthly ? Math.min(1, sum('save', monthStart) / m.monthly) : undefined,
  }
}

export const nis = (n: number) => Math.round(n).toLocaleString('he-IL') + ' ₪'
