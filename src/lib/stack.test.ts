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
