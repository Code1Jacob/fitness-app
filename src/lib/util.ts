export function todayStr(d = new Date()): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

export function shiftDate(date: string, days: number): string {
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + days)
  return todayStr(dt)
}

export function prettyDate(date: string): string {
  const t = todayStr()
  if (date === t) return 'Today'
  if (date === shiftDate(t, -1)) return 'Yesterday'
  if (date === shiftDate(t, 1)) return 'Tomorrow'
  const [y, m, d] = date.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

export const lbToKg = (lb: number) => lb * 0.45359237
export const kgToLb = (kg: number) => kg / 0.45359237
export const inToCm = (inches: number) => inches * 2.54
export const cmToIn = (cm: number) => cm / 2.54

export function guessMeal(d = new Date()): 'breakfast' | 'lunch' | 'dinner' | 'snacks' {
  const h = d.getHours()
  if (h < 10.5) return 'breakfast'
  if (h < 15) return 'lunch'
  if (h >= 17 && h < 21.5) return 'dinner'
  return 'snacks'
}

export function clamp(n: number, lo: number, hi: number) {
  return Math.min(hi, Math.max(lo, n))
}
