import { NUTRIENTS, fromGrams, type NutrientKey, type Nutrients, type Unit } from './nutrients'
import { detectCompounds } from './compounds'

export interface Serving {
  label: string
  grams: number
}

export type FoodSource = 'usda' | 'off' | 'ai' | 'custom'

export interface FoodItem {
  id: string
  source: FoodSource
  name: string
  brand?: string
  per100: Nutrients
  servings: Serving[]
  compounds: string[]
  nova?: number
  ingredientsText?: string
  barcode?: string
  dataType?: string
  imageUrl?: string
  note?: string
}

/* ---------------- USDA FoodData Central ---------------- */

interface UsdaNutrientRow {
  nutrientNumber?: string
  unitName?: string
  value?: number
  amount?: number
  nutrient?: { number?: string; unitName?: string }
}

export interface UsdaFood {
  fdcId: number
  description: string
  dataType?: string
  brandOwner?: string
  brandName?: string
  gtinUpc?: string
  ingredients?: string
  servingSize?: number
  servingSizeUnit?: string
  householdServingFullText?: string
  foodNutrients?: UsdaNutrientRow[]
  foodMeasures?: { disseminationText?: string; gramWeight?: number }[]
  foodPortions?: {
    gramWeight?: number
    amount?: number
    modifier?: string
    portionDescription?: string
    measureUnit?: { name?: string }
  }[]
}

const usdaUnit = (u?: string): Unit | 'kj' | 'iu' | undefined => {
  const x = (u ?? '').toUpperCase()
  if (x === 'G') return 'g'
  if (x === 'MG') return 'mg'
  if (x === 'UG' || x === 'µG' || x === 'MCG') return 'µg'
  if (x === 'KCAL') return 'kcal'
  if (x === 'KJ') return 'kj'
  if (x === 'IU') return 'iu'
  return undefined
}

function convert(value: number, from: Unit, to: Unit): number {
  if (from === to) return value
  const toG = from === 'mg' ? value / 1000 : from === 'µg' ? value / 1_000_000 : value
  return fromGrams(toG, to)
}

export function usdaNutrients(rows: UsdaNutrientRow[] = []): Nutrients {
  const byNumber = new Map<string, { value: number; unit?: string }>()
  for (const r of rows) {
    const num = r.nutrientNumber ?? r.nutrient?.number
    const value = r.value ?? r.amount
    if (!num || typeof value !== 'number') continue
    if (!byNumber.has(num)) byNumber.set(num, { value, unit: r.unitName ?? r.nutrient?.unitName })
  }
  const out: Nutrients = {}
  for (const meta of NUTRIENTS) {
    for (const num of meta.usda) {
      const hit = byNumber.get(num)
      if (!hit) continue
      const from = usdaUnit(hit.unit)
      if (from === 'kj' || from === 'iu') continue
      out[meta.key] = from ? convert(hit.value, from, meta.unit) : hit.value
      break
    }
  }
  // Omega-3: ALA + EPA + DHA + DPA
  const ala = byNumber.get('851')?.value ?? byNumber.get('619')?.value
  const parts = [ala, byNumber.get('629')?.value, byNumber.get('621')?.value, byNumber.get('631')?.value]
  if (parts.some((p) => typeof p === 'number')) out.omega3 = parts.reduce<number>((s, p) => s + (p ?? 0), 0)
  return out
}

export function titleCase(s: string): string {
  if (s !== s.toUpperCase()) return s
  return s.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase())
}

export function usdaToFood(f: UsdaFood): FoodItem {
  const servings: Serving[] = []
  const unit = (f.servingSizeUnit ?? '').toLowerCase()
  if (f.servingSize && (unit === 'g' || unit === 'grm' || unit === 'ml' || unit === 'mlt')) {
    servings.push({ label: f.householdServingFullText ? `1 serving (${f.householdServingFullText})` : '1 serving', grams: f.servingSize })
  }
  for (const p of f.foodPortions ?? []) {
    if (!p.gramWeight) continue
    const desc = p.portionDescription && p.portionDescription !== 'Quantity not specified'
      ? p.portionDescription
      : [p.amount, p.measureUnit?.name !== 'undetermined' ? p.measureUnit?.name : '', p.modifier].filter(Boolean).join(' ')
    if (desc) servings.push({ label: desc, grams: p.gramWeight })
  }
  for (const m of f.foodMeasures ?? []) {
    if (m.gramWeight && m.disseminationText && m.disseminationText !== 'Quantity not specified') {
      servings.push({ label: m.disseminationText, grams: m.gramWeight })
    }
  }
  const brand = f.brandName || f.brandOwner
  const name = titleCase(f.description)
  return {
    id: `usda:${f.fdcId}`,
    source: 'usda',
    name,
    brand: brand ? titleCase(brand) : undefined,
    per100: usdaNutrients(f.foodNutrients),
    servings: dedupeServings(servings),
    compounds: detectCompounds({ ingredientsText: f.ingredients, name: f.ingredients ? undefined : name }),
    ingredientsText: f.ingredients,
    barcode: f.gtinUpc,
    dataType: f.dataType,
  }
}

/* ---------------- Open Food Facts ---------------- */

export interface OffProduct {
  code?: string
  product_name?: string
  product_name_en?: string
  brands?: string
  nutriments?: Record<string, number | string>
  serving_quantity?: number | string
  serving_size?: string
  ingredients_text?: string
  ingredients_text_en?: string
  additives_tags?: string[]
  allergens_tags?: string[]
  nova_group?: number
  image_front_small_url?: string
}

export function offNutrients(n: Record<string, number | string> = {}): Nutrients {
  const num = (k: string): number | undefined => {
    const v = n[k]
    const x = typeof v === 'string' ? parseFloat(v) : v
    return typeof x === 'number' && Number.isFinite(x) ? x : undefined
  }
  const out: Nutrients = {}
  for (const meta of NUTRIENTS) {
    if (!meta.off) continue
    const v = num(`${meta.off}_100g`)
    if (v === undefined) continue
    // OFF normalizes mass nutrients to grams; energy-kcal is already kcal
    out[meta.key as NutrientKey] = meta.unit === 'kcal' ? v : fromGrams(v, meta.unit)
  }
  if (out.kcal === undefined) {
    const kj = num('energy-kj_100g') ?? num('energy_100g')
    if (kj !== undefined) out.kcal = kj / 4.184
  }
  if (out.sodium === undefined) {
    const salt = num('salt_100g')
    if (salt !== undefined) out.sodium = salt * 400 // 1 g salt ≈ 400 mg sodium
  }
  const alcoholPct = num('alcohol_100g')
  if (alcoholPct !== undefined) out.alcohol = alcoholPct * 0.789 // % vol → g per 100 ml
  return out
}

export function offToFood(p: OffProduct, barcode: string): FoodItem {
  const ingredientsText = p.ingredients_text_en || p.ingredients_text
  const name = p.product_name_en || p.product_name || 'Unnamed product'
  const brand = p.brands?.split(',')[0]?.trim()
  const servings: Serving[] = []
  const sq = typeof p.serving_quantity === 'string' ? parseFloat(p.serving_quantity) : p.serving_quantity
  if (sq && Number.isFinite(sq) && sq > 0) servings.push({ label: p.serving_size ? `1 serving (${p.serving_size})` : '1 serving', grams: sq })
  const per100 = offNutrients(p.nutriments)
  const extra = (per100.caffeine ?? 0) > 0 ? ['caffeine'] : []
  return {
    id: `off:${barcode}`,
    source: 'off',
    name,
    brand,
    per100,
    servings,
    compounds: detectCompounds({
      ingredientsText,
      additivesTags: p.additives_tags,
      allergensTags: p.allergens_tags,
      extraIds: extra,
    }),
    nova: p.nova_group,
    ingredientsText,
    barcode,
    imageUrl: p.image_front_small_url,
  }
}

export function dedupeServings(list: Serving[]): Serving[] {
  const seen = new Set<string>()
  return list.filter((s) => {
    const k = `${s.label}|${s.grams}`
    if (seen.has(k) || !(s.grams > 0)) return false
    seen.add(k)
    return true
  })
}

export function hasNutrition(f: FoodItem): boolean {
  return typeof f.per100.kcal === 'number' || typeof f.per100.protein === 'number'
}
