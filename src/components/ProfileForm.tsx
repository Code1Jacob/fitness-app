import { useState } from 'react'
import { buildTargets, type Goal, type Lifestyle, type Profile, type Sex } from '../lib/targets'
import { cmToIn, inToCm, kgToLb, lbToKg } from '../lib/util'
import { fmt } from '../lib/nutrients'

interface Props {
  initial: Profile
  submitLabel: string
  onSave: (p: Profile) => void
}

const LIFESTYLES: { id: Lifestyle; label: string }[] = [
  { id: 'desk', label: 'Mostly sitting' },
  { id: 'onFeet', label: 'On my feet' },
  { id: 'physical', label: 'Physical job' },
]
const GOALS: { id: Goal; label: string }[] = [
  { id: 'cut', label: 'Cut' },
  { id: 'maintain', label: 'Maintain' },
  { id: 'build', label: 'Lean build' },
]
const RATES = [0.25, 0.5, 0.75, 1]

export function ProfileForm({ initial, submitLabel, onSave }: Props) {
  const totalIn = Math.round(cmToIn(initial.heightCm))
  const [sex, setSex] = useState<Sex>(initial.sex)
  const [age, setAge] = useState(String(initial.age))
  const [ft, setFt] = useState(String(Math.floor(totalIn / 12)))
  const [inch, setInch] = useState(String(totalIn % 12))
  const [lb, setLb] = useState(String(Math.round(kgToLb(initial.weightKg))))
  const [bf, setBf] = useState(initial.bodyFatPct ? String(initial.bodyFatPct) : '')
  const [lifestyle, setLifestyle] = useState<Lifestyle>(initial.lifestyle)
  const [days, setDays] = useState(initial.trainingDays)
  const [mins, setMins] = useState(String(initial.sessionMinutes))
  const [goal, setGoal] = useState<Goal>(initial.goal)
  const [rateLb, setRateLb] = useState(Math.round(kgToLb(initial.rateKgPerWeek) * 4) / 4 || 0.5)

  const profile: Profile = {
    ...initial,
    sex,
    age: Number(age) || initial.age,
    heightCm: inToCm((Number(ft) || 0) * 12 + (Number(inch) || 0)) || initial.heightCm,
    weightKg: lbToKg(Number(lb) || 0) || initial.weightKg,
    bodyFatPct: bf ? Number(bf) : undefined,
    lifestyle,
    trainingDays: days,
    sessionMinutes: Number(mins) || 0,
    goal,
    rateKgPerWeek: lbToKg(rateLb),
  }
  const preview = buildTargets(profile)

  return (
    <>
      <div className="field">
        <label>Sex</label>
        <div className="seg" style={{ marginBottom: 0 }}>
          {(['male', 'female'] as Sex[]).map((s) => <button key={s} className={sex === s ? 'on' : ''} onClick={() => setSex(s)}>{s === 'male' ? 'Male' : 'Female'}</button>)}
        </div>
      </div>
      <div className="row2">
        <div className="field"><label>Age</label><input inputMode="numeric" value={age} onChange={(e) => setAge(e.target.value)} /></div>
        <div className="field"><label>Weight (lb)</label><input inputMode="decimal" value={lb} onChange={(e) => setLb(e.target.value)} /></div>
      </div>
      <div className="row2">
        <div className="field"><label>Height (ft)</label><input inputMode="numeric" value={ft} onChange={(e) => setFt(e.target.value)} /></div>
        <div className="field"><label>Height (in)</label><input inputMode="numeric" value={inch} onChange={(e) => setInch(e.target.value)} /></div>
      </div>
      <div className="field">
        <label>Body fat % (optional)</label>
        <input inputMode="decimal" placeholder="Leave blank if unsure" value={bf} onChange={(e) => setBf(e.target.value)} />
      </div>
      <div className="field">
        <label>Day to day</label>
        <div className="seg" style={{ marginBottom: 0 }}>
          {LIFESTYLES.map((l) => <button key={l.id} className={lifestyle === l.id ? 'on' : ''} onClick={() => setLifestyle(l.id)}>{l.label}</button>)}
        </div>
      </div>
      <div className="field">
        <label>Training days per week</label>
        <div className="seg" style={{ marginBottom: 0 }}>
          {[0, 1, 2, 3, 4, 5, 6, 7].map((d) => <button key={d} className={days === d ? 'on' : ''} onClick={() => setDays(d)}>{d}</button>)}
        </div>
      </div>
      <div className="field"><label>Minutes per session</label><input inputMode="numeric" value={mins} onChange={(e) => setMins(e.target.value)} /></div>
      <div className="field">
        <label>Goal</label>
        <div className="seg" style={{ marginBottom: 0 }}>
          {GOALS.map((g) => <button key={g.id} className={goal === g.id ? 'on' : ''} onClick={() => setGoal(g.id)}>{g.label}</button>)}
        </div>
      </div>
      {goal !== 'maintain' ? (
        <div className="field">
          <label>{goal === 'cut' ? 'Lose' : 'Gain'} per week</label>
          <div className="seg" style={{ marginBottom: 0 }}>
            {RATES.map((r) => <button key={r} className={rateLb === r ? 'on' : ''} onClick={() => setRateLb(r)}>{r} lb</button>)}
          </div>
        </div>
      ) : null}

      <div className="card" style={{ padding: 14 }}>
        <h2>Your starting targets</h2>
        <div className="statrow" style={{ margin: 0 }}>
          <div className="stat kcal"><b className="num">{fmt(preview.targets.kcal?.goal)}</b><span>kcal</span></div>
          <div className="stat p"><b className="num">{fmt(preview.targets.protein?.goal)}</b><span>protein g</span></div>
          <div className="stat c"><b className="num">{fmt(preview.targets.carbs?.goal)}</b><span>carbs g</span></div>
          <div className="stat f"><b className="num">{fmt(preview.targets.fat?.goal)}</b><span>fat g</span></div>
        </div>
        <div className="hint">Plus 30+ micronutrient targets. They sharpen as you log weigh-ins, and later with bloodwork.</div>
      </div>

      <button className="btn" onClick={() => onSave(profile)}>{submitLabel}</button>
    </>
  )
}
