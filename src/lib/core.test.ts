import { describe, expect, it } from 'vitest'
import { detectCompounds, matchCompoundNames } from './compounds'
import { offToFood, usdaNutrients, usdaToFood } from './foods'
import { scale } from './nutrients'
import { buildTargets, bmrFor, status, DEFAULT_PROFILE, type Profile } from './targets'
import { findLeads } from './detective'
import type { Checkin, LogEntry } from './db'
import { shiftDate } from './util'

describe('compounds', () => {
  it('finds sweeteners from additive tags and ingredient text', () => {
    const ids = detectCompounds({
      ingredientsText: 'Water, natural flavors, sucralose, potassium sorbate, Red 40',
      additivesTags: ['en:e950'],
    })
    expect(ids).toEqual(expect.arrayContaining(['sucralose', 'acek', 'sorbate', 'red40', 'naturalflavors']))
  })
  it('does not confuse peanut butter with dairy, or sugar alcohols with alcohol', () => {
    const ids = detectCompounds({ ingredientsText: 'peanuts, salt, sugar alcohols (erythritol)' })
    expect(ids).not.toContain('dairy')
    expect(ids).not.toContain('alcohol')
    expect(ids).toContain('erythritol')
    expect(ids).toContain('nuts')
  })
  it('does not match malt inside maltodextrin', () => {
    const ids = detectCompounds({ ingredientsText: 'maltodextrin' })
    expect(ids).toContain('maltodextrin')
    expect(ids).not.toContain('gluten')
  })
  it('maps photo AI names to catalog ids', () => {
    expect(matchCompoundNames(['Seed oils', 'Dairy (cheese)', 'caffeine'])).toEqual(
      expect.arrayContaining(['seedoils', 'dairy', 'caffeine']),
    )
  })
})

describe('USDA mapping', () => {
  it('converts units and sums omega-3', () => {
    const n = usdaNutrients([
      { nutrientNumber: '208', unitName: 'KCAL', value: 143 },
      { nutrientNumber: '203', unitName: 'G', value: 12.6 },
      { nutrientNumber: '307', unitName: 'MG', value: 142 },
      { nutrientNumber: '328', unitName: 'UG', value: 2 },
      { nutrientNumber: '851', unitName: 'G', value: 0.05 },
      { nutrientNumber: '621', unitName: 'G', value: 0.06 },
    ])
    expect(n.kcal).toBe(143)
    expect(n.protein).toBe(12.6)
    expect(n.sodium).toBe(142)
    expect(n.vitD).toBe(2)
    expect(n.omega3).toBeCloseTo(0.11)
  })
  it('reads detail-format nutrients and portions', () => {
    const f = usdaToFood({
      fdcId: 748967,
      description: 'Eggs, Grade A, Large, egg whole',
      dataType: 'Foundation',
      foodNutrients: [{ nutrient: { number: '203', unitName: 'g' }, amount: 12.4 }],
      foodPortions: [{ gramWeight: 50, amount: 1, measureUnit: { name: 'egg' }, modifier: 'large' }],
    })
    expect(f.per100.protein).toBe(12.4)
    expect(f.servings[0]).toEqual({ label: '1 egg large', grams: 50 })
  })
})

describe('Open Food Facts mapping', () => {
  it('converts grams to mg and µg, reads additives and NOVA', () => {
    const f = offToFood(
      {
        product_name: 'Zero Sugar Cola',
        nutriments: { 'energy-kcal_100g': 0.4, sodium_100g: 0.012, caffeine_100g: 0.0096, 'vitamin-d_100g': 0.000001 },
        additives_tags: ['en:e150d', 'en:e951', 'en:e950'],
        nova_group: 4,
        serving_quantity: '355',
        serving_size: '12 fl oz (355 ml)',
      },
      '0049000042566',
    )
    expect(f.per100.sodium).toBeCloseTo(12)
    expect(f.per100.caffeine).toBeCloseTo(9.6)
    expect(f.per100.vitD).toBeCloseTo(1)
    expect(f.compounds).toEqual(expect.arrayContaining(['aspartame', 'acek', 'caramelcolor', 'caffeine']))
    expect(f.nova).toBe(4)
    expect(f.servings[0].grams).toBe(355)
  })
})

describe('targets engine', () => {
  const p: Profile = { ...DEFAULT_PROFILE, sex: 'male', age: 21, heightCm: 178, weightKg: 72, trainingDays: 5, sessionMinutes: 60, lifestyle: 'onFeet', goal: 'maintain', rateKgPerWeek: 0.25 }

  it('uses Mifflin-St Jeor without body fat', () => {
    expect(bmrFor(p)).toBeCloseTo(10 * 72 + 6.25 * 178 - 5 * 21 + 5)
  })
  it('macros add back up to calories', () => {
    const t = buildTargets(p).targets
    const kcal = t.protein!.goal * 4 + t.carbs!.goal * 4 + t.fat!.goal * 9
    expect(Math.abs(kcal - t.kcal!.goal)).toBeLessThan(25)
  })
  it('cut lowers calories and raises protein per kg', () => {
    const m = buildTargets(p).targets
    const c = buildTargets({ ...p, goal: 'cut', rateKgPerWeek: 0.5 }).targets
    expect(c.kcal!.goal).toBeLessThan(m.kcal!.goal)
    expect(c.protein!.goal).toBeGreaterThan(m.protein!.goal)
  })
  it('training raises sodium and potassium above the baseline', () => {
    const t = buildTargets(p).targets
    expect(t.sodium!.min).toBeGreaterThan(1500)
    expect(t.potassium!.goal).toBeGreaterThan(3400)
    expect(t.potassium!.confidence).toBe('adjusted')
    expect(t.vitC!.confidence).toBe('standard')
  })
  it('lab overrides win', () => {
    const t = buildTargets({ ...p, overrides: { vitD: { goal: 50, why: 'Low on bloodwork' } } }).targets
    expect(t.vitD!.goal).toBe(50)
    expect(t.vitD!.confidence).toBe('lab')
  })
  it('flags going over an upper limit', () => {
    const t = buildTargets(p).targets
    expect(status(t.vitA!, 3500)).toBe('over')
    expect(status(t.vitA!, 900)).toBe('hit')
    expect(status(t.addedSugar!, 10)).toBe('hit')
  })
  it('scales per-100g values', () => {
    expect(scale({ kcal: 200, protein: 10 }, 50)).toEqual({ kcal: 100, protein: 5 })
  })
})

describe('food detective', () => {
  it('surfaces a compound that shows up before bad digestion days', () => {
    const food = (compounds: string[]) => ({ id: 'x', source: 'custom' as const, name: 'x', per100: {}, servings: [], compounds })
    const entries: LogEntry[] = []
    const checkins: Checkin[] = []
    const base = '2026-11-01'
    for (let i = 0; i < 20; i++) {
      const d = shiftDate(base, i * 2) // gap days so exposures don't bleed into neighbours
      const sweet = i % 2 === 0
      entries.push({ date: d, at: d, meal: 'lunch', grams: 100, food: food(sweet ? ['sucralose'] : ['dairy']) })
      checkins.push({ date: d, ratings: { digestion: sweet ? 2 : 4, energy: 3 }, updatedAt: d })
    }
    const leads = findLeads(entries, checkins)
    expect(leads[0].compound).toBe('sucralose')
    expect(leads[0].field).toBe('digestion')
    expect(leads.some((l) => l.field === 'energy')).toBe(false)
  })
})
