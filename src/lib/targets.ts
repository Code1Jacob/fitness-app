// Personal targets engine.
// Layer 1: official Dietary Reference Intakes (National Academies) for age and sex.
// Layer 2: body + goal (energy, protein, fat, carbs).
// Layer 3: training load (sodium, potassium, fluids).
// Later layers (labs, feedback) override values and change the confidence label.

import type { NutrientKey, Nutrients } from './nutrients'

export type Sex = 'male' | 'female'
export type Goal = 'cut' | 'maintain' | 'build'
export type Lifestyle = 'desk' | 'onFeet' | 'physical'

export interface Profile {
  name?: string
  sex: Sex
  age: number
  heightCm: number
  weightKg: number
  bodyFatPct?: number
  lifestyle: Lifestyle
  trainingDays: number
  sessionMinutes: number
  goal: Goal
  /** weekly rate for cut or build, in kg per week */
  rateKgPerWeek: number
  /** manual overrides set by the user or from lab work */
  overrides?: Partial<Record<NutrientKey, { goal?: number; min?: number; max?: number; why?: string }>>
}

export type Confidence = 'standard' | 'adjusted' | 'experimental' | 'lab'
export type TargetKind = 'reach' | 'limit' | 'range' | 'track'

export interface Target {
  key: NutrientKey
  kind: TargetKind
  /** the number the bar fills toward */
  goal: number
  min?: number
  /** upper safe limit or ceiling */
  max?: number
  confidence: Confidence
  why: string
}

export interface TargetSet {
  bmr: number
  tdee: number
  targets: Partial<Record<NutrientKey, Target>>
}

const LIFESTYLE_FACTOR: Record<Lifestyle, number> = { desk: 1.2, onFeet: 1.35, physical: 1.5 }

export function bmrFor(p: Profile): number {
  if (p.bodyFatPct && p.bodyFatPct > 3 && p.bodyFatPct < 60) {
    const lbm = p.weightKg * (1 - p.bodyFatPct / 100)
    return 370 + 21.6 * lbm // Katch-McArdle
  }
  const base = 10 * p.weightKg + 6.25 * p.heightCm - 5 * p.age // Mifflin-St Jeor
  return p.sex === 'male' ? base + 5 : base - 161
}

/** Average daily training burn: resistance training ≈ 0.08 kcal per kg per minute */
export function trainingKcalPerDay(p: Profile): number {
  return (p.trainingDays * p.sessionMinutes * 0.08 * p.weightKg) / 7
}

export function tdeeFor(p: Profile): number {
  return bmrFor(p) * LIFESTYLE_FACTOR[p.lifestyle] + trainingKcalPerDay(p)
}

type DriRow = { male: number; female: number; ul?: number }

/** DRIs for adults 19 to 50 (RDA or AI), with tolerable upper limits where set. */
const DRI: Partial<Record<NutrientKey, DriRow>> = {
  potassium: { male: 3400, female: 2600 },
  calcium: { male: 1000, female: 1000, ul: 2500 },
  iron: { male: 8, female: 18, ul: 45 },
  magnesium: { male: 400, female: 310 },
  zinc: { male: 11, female: 8, ul: 40 },
  phosphorus: { male: 700, female: 700, ul: 4000 },
  selenium: { male: 55, female: 55, ul: 400 },
  copper: { male: 0.9, female: 0.9, ul: 10 },
  manganese: { male: 2.3, female: 1.8, ul: 11 },
  vitA: { male: 900, female: 700, ul: 3000 },
  vitC: { male: 90, female: 75, ul: 2000 },
  vitD: { male: 15, female: 15, ul: 100 },
  vitE: { male: 15, female: 15 },
  vitK: { male: 120, female: 90 },
  thiamin: { male: 1.2, female: 1.1 },
  riboflavin: { male: 1.3, female: 1.1 },
  niacin: { male: 16, female: 14 },
  b6: { male: 1.3, female: 1.3, ul: 100 },
  folate: { male: 400, female: 400 },
  b12: { male: 2.4, female: 2.4 },
  choline: { male: 550, female: 425, ul: 3500 },
  omega3: { male: 1.6, female: 1.1 },
}

const round = (n: number, step = 1) => Math.round(n / step) * step

export function buildTargets(p: Profile): TargetSet {
  const bmr = bmrFor(p)
  const tdee = tdeeFor(p)
  const t: Partial<Record<NutrientKey, Target>> = {}

  // Energy: 1 kg of body mass change ≈ 7700 kcal
  const dailyDelta = (p.rateKgPerWeek * 7700) / 7
  let kcal = tdee
  if (p.goal === 'cut') kcal = tdee - dailyDelta
  if (p.goal === 'build') kcal = tdee + dailyDelta
  const floor = p.sex === 'male' ? 1500 : 1200
  kcal = Math.max(floor, kcal)
  t.kcal = {
    key: 'kcal', kind: 'reach', goal: round(kcal, 10), confidence: 'adjusted',
    why: `Estimated burn ${round(tdee, 10)} kcal (base ${round(bmr, 10)} × lifestyle + training)${p.goal === 'maintain' ? '' : `, ${p.goal === 'cut' ? 'minus' : 'plus'} ${round(dailyDelta, 10)} kcal/day for ${p.rateKgPerWeek} kg/week`}. Weekly weight trend will correct this.`,
  }

  const proteinPerKg = p.goal === 'cut' ? 2.2 : p.goal === 'build' ? 1.8 : 1.8
  const protein = proteinPerKg * p.weightKg
  t.protein = {
    key: 'protein', kind: 'reach', goal: round(protein), confidence: 'adjusted',
    why: p.goal === 'cut'
      ? `${proteinPerKg} g per kg bodyweight: top of the 1.6–2.2 g/kg research range, to protect muscle in a deficit.`
      : `${proteinPerKg} g per kg bodyweight: middle of the 1.6–2.2 g/kg research range for muscle growth.`,
  }

  const fat = Math.max(0.6 * p.weightKg, (kcal * 0.27) / 9)
  t.fat = {
    key: 'fat', kind: 'reach', goal: round(fat), confidence: 'adjusted',
    why: '27% of calories, never below 0.6 g per kg to support hormones.',
  }

  const carbs = Math.max(0, (kcal - protein * 4 - fat * 9) / 4)
  t.carbs = {
    key: 'carbs', kind: 'reach', goal: round(carbs), confidence: 'adjusted',
    why: 'Remaining calories after protein and fat; fuels training.',
  }

  t.fiber = {
    key: 'fiber', kind: 'reach', goal: round((kcal / 1000) * 14), confidence: 'standard',
    why: '14 g per 1,000 kcal (Dietary Guidelines for Americans).',
  }
  t.addedSugar = {
    key: 'addedSugar', kind: 'limit', goal: round((kcal * 0.1) / 4), max: round((kcal * 0.1) / 4), confidence: 'standard',
    why: 'Under 10% of calories (Dietary Guidelines for Americans).',
  }
  t.satFat = {
    key: 'satFat', kind: 'limit', goal: round((kcal * 0.1) / 9), max: round((kcal * 0.1) / 9), confidence: 'standard',
    why: 'Under 10% of calories (Dietary Guidelines for Americans).',
  }

  // Training load: sweat sodium ~500–1000 mg per hour; use 500 mg/h averaged over the week
  const weeklyHours = (p.trainingDays * p.sessionMinutes) / 60
  const sweatSodium = (weeklyHours * 500) / 7
  t.sodium = {
    key: 'sodium', kind: 'range', goal: round(1500 + sweatSodium, 50), min: round(1500 + sweatSodium, 50), max: round(2300 + sweatSodium, 50),
    confidence: weeklyHours > 0 ? 'adjusted' : 'standard',
    why: `1,500 mg adequate intake to 2,300 mg reduction limit${weeklyHours > 0 ? `, plus about ${round(sweatSodium, 10)} mg/day for sweat losses from ${round(weeklyHours, 0.5)} h of training a week` : ''}.`,
  }

  for (const [key, row] of Object.entries(DRI) as [NutrientKey, DriRow][]) {
    let goal = p.sex === 'male' ? row.male : row.female
    let why = `Official ${key === 'omega3' ? 'adequate intake for ALA omega-3' : 'daily intake'} for a ${p.sex === 'male' ? 'man' : 'woman'} aged 19 to 50.`
    let confidence: Confidence = 'standard'
    if (key === 'potassium' && weeklyHours > 0) {
      const extra = (weeklyHours * 150) / 7
      goal += extra
      confidence = 'adjusted'
      why += ` Plus about ${round(extra, 10)} mg/day for sweat losses.`
    }
    if (key === 'magnesium' && p.age >= 31 && p.sex === 'male') goal = 420
    if (key === 'magnesium' && p.age >= 31 && p.sex === 'female') goal = 320
    t[key] = { key, kind: 'reach', goal, max: row.ul, confidence, why: row.ul ? `${why} Upper limit ${row.ul}.` : why }
  }

  t.caffeine = { key: 'caffeine', kind: 'limit', goal: 400, max: 400, confidence: 'standard', why: 'FDA: up to 400 mg a day is not generally linked to negative effects in healthy adults.' }
  t.cholesterol = { key: 'cholesterol', kind: 'track', goal: 300, confidence: 'experimental', why: 'Tracked only, never flagged. There is no current official limit; 300 mg was the older guideline.' }

  // User or lab overrides win
  for (const [key, o] of Object.entries(p.overrides ?? {}) as [NutrientKey, NonNullable<Profile['overrides']>[NutrientKey]][]) {
    if (!o) continue
    const prev = t[key]
    t[key] = {
      key,
      kind: prev?.kind ?? 'reach',
      goal: o.goal ?? prev?.goal ?? 0,
      min: o.min ?? prev?.min,
      max: o.max ?? prev?.max,
      confidence: 'lab',
      why: o.why ?? 'Set by you.',
    }
  }

  return { bmr, tdee, targets: t }
}

export type Status = 'empty' | 'low' | 'close' | 'hit' | 'over' | 'info'

/** How a day's intake sits against a target, for coloring bars. */
export function status(t: Target, value: number): Status {
  if (!value) return 'empty'
  if (t.kind === 'track') return 'info'
  if (t.kind === 'limit') return value > (t.max ?? t.goal) ? 'over' : 'hit'
  if (t.max !== undefined && value > t.max) return 'over'
  if (t.kind === 'range' && t.min !== undefined) return value < t.min ? (value / t.min >= 0.75 ? 'close' : 'low') : 'hit'
  const pct = value / t.goal
  if (pct >= 1) return 'hit'
  if (pct >= 0.75) return 'close'
  return 'low'
}

export function percent(t: Target, value: number): number {
  return t.goal > 0 ? value / t.goal : 0
}

export const DEFAULT_PROFILE: Profile = {
  sex: 'male',
  age: 25,
  heightCm: 175,
  weightKg: 75,
  lifestyle: 'onFeet',
  trainingDays: 4,
  sessionMinutes: 60,
  goal: 'maintain',
  rateKgPerWeek: 0.25,
}

export function totalsAgainst(targets: TargetSet, totals: Nutrients) {
  return Object.values(targets.targets).map((t) => ({ t, v: totals[t.key] ?? 0 }))
}
