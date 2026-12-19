// Food Detective: links compounds eaten to how Jacob felt.
// Exposure window: the check-in day plus the day before (roughly 2 to 48 hours).

import type { Checkin, CheckinKey, LogEntry } from './db'
import { CHECKIN_FIELDS } from './db'
import { shiftDate } from './util'

export interface Lead {
  compound: string
  field: CheckinKey
  exposedAvg: number
  cleanAvg: number
  diff: number
  exposedDays: number
  cleanDays: number
}

export function exposuresByDate(entries: LogEntry[]): Map<string, Set<string>> {
  const map = new Map<string, Set<string>>()
  for (const e of entries) {
    const set = map.get(e.date) ?? new Set<string>()
    for (const c of e.food.compounds) set.add(c)
    map.set(e.date, set)
  }
  return map
}

export function findLeads(entries: LogEntry[], checkins: Checkin[], minEach = 3, threshold = 0.75): Lead[] {
  const byDate = exposuresByDate(entries)
  // a day counts as logged only with real food, not just supplements
  const loggedDates = new Set(entries.filter((e) => !e.doseNutrients).map((e) => e.date))
  // only use check-in days where food was logged that day or the day before
  const usable = checkins.filter((c) => loggedDates.has(c.date) || loggedDates.has(shiftDate(c.date, -1)))
  const allCompounds = new Set<string>()
  for (const s of byDate.values()) for (const c of s) allCompounds.add(c)

  const leads: Lead[] = []
  for (const compound of allCompounds) {
    for (const { key } of CHECKIN_FIELDS) {
      const exposed: number[] = []
      const clean: number[] = []
      for (const c of usable) {
        const r = c.ratings[key]
        if (typeof r !== 'number') continue
        const hit = byDate.get(c.date)?.has(compound) || byDate.get(shiftDate(c.date, -1))?.has(compound)
        ;(hit ? exposed : clean).push(r)
      }
      if (exposed.length < minEach || clean.length < minEach) continue
      const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length
      const exposedAvg = avg(exposed)
      const cleanAvg = avg(clean)
      const diff = exposedAvg - cleanAvg
      if (diff <= -threshold) {
        leads.push({ compound, field: key, exposedAvg, cleanAvg, diff, exposedDays: exposed.length, cleanDays: clean.length })
      }
    }
  }
  const score = (l: Lead) => l.diff * Math.sqrt(Math.min(l.exposedDays, l.cleanDays))
  return leads.sort((a, b) => score(a) - score(b)).slice(0, 8)
}

export function compoundCounts(entries: LogEntry[]): Record<string, number> {
  const out: Record<string, number> = {}
  for (const e of entries) for (const c of e.food.compounds) out[c] = (out[c] ?? 0) + 1
  return out
}
