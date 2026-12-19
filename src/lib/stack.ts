import type { Nutrients } from './nutrients'
import type { LogEntry } from './db'

export interface Supplement {
  id: string
  name: string
  dose: string
  nutrients: Nutrients
  compounds: string[]
}

export function missingDoses(stack: Supplement[], entries: LogEntry[], date: string): LogEntry[] {
  const taken = new Set(entries.filter(e => e.date === date && e.doseNutrients).map(e => e.food.id))
  return stack.filter(s => !taken.has(s.id)).map(s => ({
    date, at: new Date().toISOString(), meal: 'snacks', grams: 0,
    servingLabel: s.dose, doseNutrients: { ...s.nutrients },
    food: { id: s.id, name: s.name, source: 'custom', per100: {}, servings: [], compounds: [...s.compounds] },
  }))
}
