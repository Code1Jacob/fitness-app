import { expect, it } from 'vitest'
import { waterGoal, missingDoses } from './stack'
import { sumEntries } from './db'

it('averages training across the week', () => {
  expect(waterGoal({ sex: 'male', trainingDays: 0, sessionMinutes: 60 })).toBe(3)
  expect(waterGoal({ sex: 'female', trainingDays: 7, sessionMinutes: 60 })).toBeCloseTo(2.7)
})

it('counts a dose once per day, preserving its nutrients and compounds', () => {
  const stack = [{ id: 'a', name: 'D3', dose: '1 tablet', nutrients: { vitD: 25 }, compounds: ['sucralose'] }]
  const entries = missingDoses(stack, [], '2026-01-01')
  stack[0].nutrients.vitD = 10
  stack[0].compounds.pop()
  expect(sumEntries(entries).vitD).toBe(25)
  expect(entries[0].food.compounds).toEqual(['sucralose'])
  expect(missingDoses(stack, entries, '2026-01-01')).toHaveLength(0)
  expect(missingDoses(stack, entries, '2026-01-02')).toHaveLength(1)
})

it('supplement-only days do not count as food-logged days for the detective', async () => {
  const { findLeads } = await import('./detective')
  const food = (compounds: string[]) => ({ id: 'f', source: 'custom' as const, name: 'f', per100: {}, servings: [], compounds })
  const dose = missingDoses([{ id: 's', name: 'D3', dose: '1', nutrients: { vitD: 25 }, compounds: [] }], [], '2026-02-01')[0]
  const checkins = [{ date: '2026-02-01', ratings: { digestion: 1 }, updatedAt: '' }]
  // only a supplement that day: no usable check-in, so no leads even with a low rating
  expect(findLeads([dose], checkins, 1, 0)).toEqual([])
  // the same day with real food logged does produce a lead
  const meal = { ...dose, doseNutrients: undefined, food: food(['dairy']) }
  const clean = { ...meal, date: '2026-02-05', food: food([]) }
  expect(findLeads([meal, clean], [...checkins, { date: '2026-02-05', ratings: { digestion: 5 }, updatedAt: '' }], 1, 0)[0].compound).toBe('dairy')
})
