import { searchFoods } from './api'
import type { FoodItem } from './foods'
import { MICRO_KEYS, type Nutrients } from './nutrients'

export function fillMicros(original: Nutrients, match?: FoodItem) {
  const result = { ...original }
  for (const key of MICRO_KEYS) {
    const value = match?.per100[key]
    if (result[key] == null && value != null) result[key] = value
  }
  return result
}

export async function photoMatches(name: string) {
  // Retain USDA relevance order within the two reference datasets.
  try {
    const foods = await searchFoods(name, 'basic')
    return foods.filter(f => (f.dataType === 'Foundation' || f.dataType === 'SR Legacy')
      && MICRO_KEYS.some(k => f.per100[k] != null)).slice(0, 5)
  } catch {
    return []
  }
}
