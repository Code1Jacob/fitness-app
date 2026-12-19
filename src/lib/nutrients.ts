// Single source of truth for every nutrient the app tracks.
// All per-100g values are stored in the unit listed here.

export type NutrientKey =
  | 'kcal' | 'protein' | 'carbs' | 'fat' | 'fiber' | 'sugar' | 'addedSugar'
  | 'satFat' | 'transFat' | 'cholesterol' | 'omega3'
  | 'sodium' | 'potassium' | 'calcium' | 'iron' | 'magnesium' | 'zinc'
  | 'phosphorus' | 'selenium' | 'copper' | 'manganese'
  | 'vitA' | 'vitC' | 'vitD' | 'vitE' | 'vitK' | 'thiamin' | 'riboflavin'
  | 'niacin' | 'b6' | 'folate' | 'b12' | 'choline'
  | 'caffeine' | 'alcohol'

export type Unit = 'kcal' | 'g' | 'mg' | 'µg'
export type Group = 'energy' | 'macro' | 'fat' | 'mineral' | 'vitamin' | 'other'

export interface NutrientMeta {
  key: NutrientKey
  label: string
  short: string
  unit: Unit
  group: Group
  /** USDA FoodData Central nutrient numbers, first match wins */
  usda: string[]
  /** Open Food Facts nutriment base key (without _100g). OFF stores mass nutrients in grams. */
  off?: string
}

export const NUTRIENTS: NutrientMeta[] = [
  { key: 'kcal', label: 'Calories', short: 'kcal', unit: 'kcal', group: 'energy', usda: ['208', '958', '957'], off: 'energy-kcal' },
  { key: 'protein', label: 'Protein', short: 'Protein', unit: 'g', group: 'macro', usda: ['203'], off: 'proteins' },
  { key: 'carbs', label: 'Carbs', short: 'Carbs', unit: 'g', group: 'macro', usda: ['205', '205.2'], off: 'carbohydrates' },
  { key: 'fat', label: 'Fat', short: 'Fat', unit: 'g', group: 'macro', usda: ['204', '298'], off: 'fat' },
  { key: 'fiber', label: 'Fiber', short: 'Fiber', unit: 'g', group: 'macro', usda: ['291', '293'], off: 'fiber' },
  { key: 'sugar', label: 'Total sugar', short: 'Sugar', unit: 'g', group: 'macro', usda: ['269', '269.3'], off: 'sugars' },
  { key: 'addedSugar', label: 'Added sugar', short: 'Added sugar', unit: 'g', group: 'macro', usda: ['539'], off: 'added-sugars' },
  { key: 'satFat', label: 'Saturated fat', short: 'Sat fat', unit: 'g', group: 'fat', usda: ['606'], off: 'saturated-fat' },
  { key: 'transFat', label: 'Trans fat', short: 'Trans fat', unit: 'g', group: 'fat', usda: ['605'], off: 'trans-fat' },
  { key: 'cholesterol', label: 'Cholesterol', short: 'Cholesterol', unit: 'mg', group: 'fat', usda: ['601'], off: 'cholesterol' },
  { key: 'omega3', label: 'Omega-3', short: 'Omega-3', unit: 'g', group: 'fat', usda: [], off: 'omega-3-fat' },
  { key: 'sodium', label: 'Sodium', short: 'Sodium', unit: 'mg', group: 'mineral', usda: ['307'], off: 'sodium' },
  { key: 'potassium', label: 'Potassium', short: 'Potassium', unit: 'mg', group: 'mineral', usda: ['306'], off: 'potassium' },
  { key: 'calcium', label: 'Calcium', short: 'Calcium', unit: 'mg', group: 'mineral', usda: ['301'], off: 'calcium' },
  { key: 'iron', label: 'Iron', short: 'Iron', unit: 'mg', group: 'mineral', usda: ['303'], off: 'iron' },
  { key: 'magnesium', label: 'Magnesium', short: 'Magnesium', unit: 'mg', group: 'mineral', usda: ['304'], off: 'magnesium' },
  { key: 'zinc', label: 'Zinc', short: 'Zinc', unit: 'mg', group: 'mineral', usda: ['309'], off: 'zinc' },
  { key: 'phosphorus', label: 'Phosphorus', short: 'Phosphorus', unit: 'mg', group: 'mineral', usda: ['305'], off: 'phosphorus' },
  { key: 'selenium', label: 'Selenium', short: 'Selenium', unit: 'µg', group: 'mineral', usda: ['317'], off: 'selenium' },
  { key: 'copper', label: 'Copper', short: 'Copper', unit: 'mg', group: 'mineral', usda: ['312'], off: 'copper' },
  { key: 'manganese', label: 'Manganese', short: 'Manganese', unit: 'mg', group: 'mineral', usda: ['315'], off: 'manganese' },
  { key: 'vitA', label: 'Vitamin A', short: 'Vit A', unit: 'µg', group: 'vitamin', usda: ['320'], off: 'vitamin-a' },
  { key: 'vitC', label: 'Vitamin C', short: 'Vit C', unit: 'mg', group: 'vitamin', usda: ['401'], off: 'vitamin-c' },
  { key: 'vitD', label: 'Vitamin D', short: 'Vit D', unit: 'µg', group: 'vitamin', usda: ['328'], off: 'vitamin-d' },
  { key: 'vitE', label: 'Vitamin E', short: 'Vit E', unit: 'mg', group: 'vitamin', usda: ['323'], off: 'vitamin-e' },
  { key: 'vitK', label: 'Vitamin K', short: 'Vit K', unit: 'µg', group: 'vitamin', usda: ['430'], off: 'vitamin-k' },
  { key: 'thiamin', label: 'Thiamin (B1)', short: 'B1', unit: 'mg', group: 'vitamin', usda: ['404'], off: 'vitamin-b1' },
  { key: 'riboflavin', label: 'Riboflavin (B2)', short: 'B2', unit: 'mg', group: 'vitamin', usda: ['405'], off: 'vitamin-b2' },
  { key: 'niacin', label: 'Niacin (B3)', short: 'B3', unit: 'mg', group: 'vitamin', usda: ['406'], off: 'vitamin-pp' },
  { key: 'b6', label: 'Vitamin B6', short: 'B6', unit: 'mg', group: 'vitamin', usda: ['415'], off: 'vitamin-b6' },
  { key: 'folate', label: 'Folate', short: 'Folate', unit: 'µg', group: 'vitamin', usda: ['435', '417'], off: 'vitamin-b9' },
  { key: 'b12', label: 'Vitamin B12', short: 'B12', unit: 'µg', group: 'vitamin', usda: ['418'], off: 'vitamin-b12' },
  { key: 'choline', label: 'Choline', short: 'Choline', unit: 'mg', group: 'vitamin', usda: ['421'], off: 'choline' },
  { key: 'caffeine', label: 'Caffeine', short: 'Caffeine', unit: 'mg', group: 'other', usda: ['262'], off: 'caffeine' },
  { key: 'alcohol', label: 'Alcohol', short: 'Alcohol', unit: 'g', group: 'other', usda: ['221'] },
]

export const META: Record<NutrientKey, NutrientMeta> = Object.fromEntries(
  NUTRIENTS.map((n) => [n.key, n]),
) as Record<NutrientKey, NutrientMeta>

export const MICRO_KEYS: NutrientKey[] = NUTRIENTS.filter(
  (n) => n.group === 'mineral' || n.group === 'vitamin' || n.key === 'omega3',
).map((n) => n.key)

export type Nutrients = Partial<Record<NutrientKey, number>>

/** Scale per-100g nutrients to an amount in grams. */
export function scale(per100: Nutrients, grams: number): Nutrients {
  const f = grams / 100
  const out: Nutrients = {}
  for (const [k, v] of Object.entries(per100)) {
    if (typeof v === 'number' && Number.isFinite(v)) out[k as NutrientKey] = v * f
  }
  return out
}

export function add(a: Nutrients, b: Nutrients): Nutrients {
  const out: Nutrients = { ...a }
  for (const [k, v] of Object.entries(b)) {
    if (typeof v === 'number' && Number.isFinite(v)) {
      const key = k as NutrientKey
      out[key] = (out[key] ?? 0) + v
    }
  }
  return out
}

/** Grams-to-unit factor for converting values stored in grams (OFF) */
export function fromGrams(valueG: number, unit: Unit): number {
  if (unit === 'mg') return valueG * 1000
  if (unit === 'µg') return valueG * 1_000_000
  return valueG
}

export function fmt(value: number | undefined, unit?: Unit): string {
  if (value === undefined || !Number.isFinite(value)) return '–'
  if (value === 0) return unit ? `0 ${unit}` : '0'
  const v = Math.abs(value)
  const s = v >= 100 ? Math.round(value).toString() : v >= 10 ? value.toFixed(0) : v >= 1 ? value.toFixed(1) : value.toFixed(2)
  return unit ? `${s} ${unit}` : s
}
