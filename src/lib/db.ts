import Dexie, { type EntityTable } from 'dexie'
import type { FoodItem } from './foods'
import type { Profile } from './targets'
import { add, scale, type Nutrients } from './nutrients'

export type Meal = 'breakfast' | 'lunch' | 'dinner' | 'snacks'
export const MEALS: Meal[] = ['breakfast', 'lunch', 'dinner', 'snacks']
export const MEAL_LABEL: Record<Meal, string> = { breakfast: 'Breakfast', lunch: 'Lunch', dinner: 'Dinner', snacks: 'Snacks' }

export interface LogEntry {
  id?: number
  /** local date, YYYY-MM-DD */
  date: string
  /** ISO timestamp when eaten */
  at: string
  meal: Meal
  grams: number
  doseNutrients?: Nutrients
  servingLabel?: string
  /** snapshot of the food so old logs never change if the database does */
  food: FoodItem
}

export const CHECKIN_FIELDS = [
  { key: 'energy', label: 'Energy', low: 'Drained', high: 'Wired' },
  { key: 'digestion', label: 'Digestion', low: 'Rough', high: 'Perfect' },
  { key: 'sleep', label: 'Sleep', low: 'Awful', high: 'Great' },
  { key: 'mood', label: 'Mood', low: 'Low', high: 'Great' },
  { key: 'focus', label: 'Focus', low: 'Foggy', high: 'Sharp' },
  { key: 'skin', label: 'Skin', low: 'Breakouts', high: 'Clear' },
  { key: 'cravings', label: 'Cravings', low: 'Intense', high: 'None' },
  { key: 'workout', label: 'Workout', low: 'Weak', high: 'Strong' },
] as const

export type CheckinKey = (typeof CHECKIN_FIELDS)[number]['key']

export interface Checkin {
  date: string
  ratings: Partial<Record<CheckinKey, number>>
  symptoms?: string
  notes?: string
  updatedAt: string
}

export interface WeighIn {
  date: string
  kg: number
}

export interface Setting {
  key: string
  value: unknown
}

export const db = new Dexie('fitness-app') as Dexie & {
  entries: EntityTable<LogEntry, 'id'>
  foods: EntityTable<FoodItem & { lastUsed: string; uses: number }, 'id'>
  checkins: EntityTable<Checkin, 'date'>
  weights: EntityTable<WeighIn, 'date'>
  settings: EntityTable<Setting, 'key'>
}

db.version(1).stores({
  entries: '++id, date, meal, at',
  foods: 'id, lastUsed, uses, barcode',
  checkins: 'date',
  weights: 'date',
  settings: 'key',
})

export async function getProfile(): Promise<Profile | undefined> {
  return (await db.settings.get('profile'))?.value as Profile | undefined
}

export async function saveProfile(p: Profile) {
  await db.settings.put({ key: 'profile', value: p })
}

export async function logFood(food: FoodItem, grams: number, meal: Meal, date: string, servingLabel?: string) {
  const now = new Date().toISOString()
  await db.transaction('rw', db.entries, db.foods, async () => {
    await db.entries.add({ date, at: now, meal, grams, servingLabel, food })
    const prev = await db.foods.get(food.id)
    await db.foods.put({ ...food, lastUsed: now, uses: (prev?.uses ?? 0) + 1 })
  })
}

export function entryNutrients(e: LogEntry): Nutrients {
  return e.doseNutrients ?? scale(e.food.per100, e.grams)
}

export function sumEntries(entries: LogEntry[]): Nutrients {
  return entries.reduce<Nutrients>((acc, e) => add(acc, entryNutrients(e)), {})
}

/** Full backup as JSON (the database lives on the phone, so back it up). */
export async function exportAll() {
  return {
    app: 'fitness-app',
    version: 1,
    exportedAt: new Date().toISOString(),
    entries: await db.entries.toArray(),
    foods: await db.foods.toArray(),
    checkins: await db.checkins.toArray(),
    weights: await db.weights.toArray(),
    settings: await db.settings.toArray(),
  }
}

export async function importAll(data: Awaited<ReturnType<typeof exportAll>>) {
  if (data?.app !== 'fitness-app') throw new Error('Not a fitness-app backup file')
  await db.transaction('rw', [db.entries, db.foods, db.checkins, db.weights, db.settings], async () => {
    await Promise.all([db.entries.clear(), db.foods.clear(), db.checkins.clear(), db.weights.clear(), db.settings.clear()])
    await db.entries.bulkAdd(data.entries)
    await db.foods.bulkPut(data.foods)
    await db.checkins.bulkPut(data.checkins)
    await db.weights.bulkPut(data.weights)
    await db.settings.bulkPut(data.settings)
  })
}

/** Ask the browser not to evict our data. */
export async function requestPersistence() {
  try {
    if (navigator.storage?.persist) await navigator.storage.persist()
  } catch {
    /* not supported */
  }
}
