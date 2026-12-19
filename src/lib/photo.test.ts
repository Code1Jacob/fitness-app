import { expect, it, vi } from 'vitest'
import { searchFoods } from './api'
import { fillMicros, photoMatches } from './photo'
import type { FoodItem } from './foods'

vi.mock('./api', () => ({ searchFoods: vi.fn() }))
const chicken: FoodItem = {
  id: '1', name: 'Grilled chicken', dataType: 'SR Legacy', source: 'usda',
  servings: [], compounds: [], per100: { kcal: 180, protein: 30, b6: 0.6, niacin: 12, selenium: 25, phosphorus: 210 },
}

it('fills gaps for chicken and rice without overwriting estimates or carrying over a prior choice', () => {
  const ai = { kcal: 150, protein: 24, b6: 0.4, iron: 0 }
  const rice = { ...chicken, name: 'Rice', per100: { phosphorus: 40, iron: 1 } }
  expect(fillMicros(ai, chicken)).toEqual({ ...ai, niacin: 12, selenium: 25, phosphorus: 210 })
  expect(fillMicros(ai, rice)).toEqual({ ...ai, phosphorus: 40 })
  expect(fillMicros(ai)).toEqual(ai)
})

it('offers up to five reference foods and tolerates outages', async () => {
  vi.mocked(searchFoods).mockResolvedValueOnce([{ ...chicken, dataType: 'Branded' },
    ...Array.from({ length: 6 }, (_, i) => ({ ...chicken, id: String(i) }))])
  expect((await photoMatches('chicken')).map(f => f.id)).toEqual(['0','1','2','3','4'])
  vi.mocked(searchFoods).mockRejectedValueOnce(new Error('offline'))
  expect(await photoMatches('rice')).toEqual([])
})
