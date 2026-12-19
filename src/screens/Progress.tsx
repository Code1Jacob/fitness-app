import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, saveProfile, sumEntries } from '../lib/db'
import { fmt } from '../lib/nutrients'
import { useApp } from '../lib/store'
import { kgToLb, lbToKg, prettyDate, shiftDate, todayStr } from '../lib/util'

export function Progress() {
  const { profile, targets, toast } = useApp()
  const weights = useLiveQuery(() => db.weights.orderBy('date').toArray(), []) ?? []
  const since = shiftDate(todayStr(), -27)
  const entries = useLiveQuery(() => db.entries.where('date').aboveOrEqual(since).toArray(), [since]) ?? []
  const [lb, setLb] = useState('')

  async function logWeight() {
    const v = Number(lb)
    if (!(v > 50 && v < 700)) return
    const kg = lbToKg(v)
    await db.weights.put({ date: todayStr(), kg })
    await saveProfile({ ...profile, weightKg: kg })
    setLb('')
    toast('Weigh-in saved')
  }

  // 7-day rolling average smooths water swings
  const points = weights.map((w, i) => {
    const windowStart = shiftDate(w.date, -6)
    const win = weights.slice(0, i + 1).filter((x) => x.date >= windowStart)
    return { date: w.date, lb: kgToLb(w.kg), avg: kgToLb(win.reduce((s, x) => s + x.kg, 0) / win.length) }
  })
  const recent = points.slice(-60)
  const last = recent[recent.length - 1]
  const weekAgo = recent.filter((p) => p.date <= shiftDate(todayStr(), -7)).pop()
  const change = last && weekAgo ? last.avg - weekAgo.avg : null

  const weeks = [0, 1, 2, 3].map((w) => {
    const end = shiftDate(todayStr(), -7 * w)
    const start = shiftDate(end, -6)
    const list = entries.filter((e) => e.date >= start && e.date <= end)
    // supplement-only days don't count as food-logged days
    const loggedDays = new Set(list.filter((e) => !e.doseNutrients).map((e) => e.date)).size
    const tot = sumEntries(list)
    return {
      label: w === 0 ? 'This week' : w === 1 ? 'Last week' : `${w} weeks ago`,
      days: loggedDays,
      kcal: loggedDays ? (tot.kcal ?? 0) / loggedDays : 0,
      protein: loggedDays ? (tot.protein ?? 0) / loggedDays : 0,
    }
  })

  return (
    <>
      <div className="topbar"><h1>Progress</h1></div>

      <div className="card">
        <h2>Weigh-in <small>morning, after bathroom</small></h2>
        <div className="inline">
          <input inputMode="decimal" placeholder="Weight in lb" value={lb} onChange={(e) => setLb(e.target.value)} />
          <button className="btn small" style={{ flex: 'none' }} onClick={logWeight}>Save</button>
        </div>
        {last ? (
          <div className="statrow" style={{ gridTemplateColumns: 'repeat(3, 1fr)', marginBottom: 0 }}>
            <div className="stat"><b className="num">{last.lb.toFixed(1)}</b><span>latest lb</span></div>
            <div className="stat kcal"><b className="num">{last.avg.toFixed(1)}</b><span>7-day avg</span></div>
            <div className="stat"><b className="num" style={{ color: change === null ? undefined : change < 0 ? 'var(--cyan)' : 'var(--amber)' }}>{change === null ? '–' : `${change > 0 ? '+' : ''}${change.toFixed(1)}`}</b><span>vs last week</span></div>
          </div>
        ) : <div className="hint">Weigh in daily. The 7-day average is the number that matters.</div>}
        {recent.length >= 2 ? <WeightChart points={recent} /> : null}
      </div>

      <div className="card">
        <h2>Weekly averages <small>days with food logged</small></h2>
        {weeks.map((w) => (
          <div className="tgt" key={w.label}>
            <div><b>{w.label}</b> <span className="hint" style={{ margin: 0 }}>· {w.days}/7 days</span></div>
            <div className="v num">
              {w.days ? <><span style={{ color: 'var(--lime)' }}>{fmt(w.kcal)}</span> kcal · <span style={{ color: 'var(--cyan)' }}>{fmt(w.protein)}</span> g P</> : '–'}
            </div>
          </div>
        ))}
        <div className="hint">Targets: {fmt(targets.targets.kcal?.goal)} kcal · {fmt(targets.targets.protein?.goal)} g protein</div>
      </div>

      {recent.length ? (
        <div className="card">
          <h2>History</h2>
          {[...recent].reverse().slice(0, 10).map((p) => (
            <div className="tgt" key={p.date}><div>{prettyDate(p.date)}</div><div className="v num">{p.lb.toFixed(1)} lb</div></div>
          ))}
        </div>
      ) : null}
    </>
  )
}

function WeightChart({ points }: { points: { date: string; lb: number; avg: number }[] }) {
  const w = 320, h = 120, pad = 6
  const all = points.flatMap((p) => [p.lb, p.avg])
  const lo = Math.min(...all) - 0.5
  const hi = Math.max(...all) + 0.5
  const x = (i: number) => pad + (i / Math.max(1, points.length - 1)) * (w - pad * 2)
  const y = (v: number) => pad + (1 - (v - lo) / (hi - lo)) * (h - pad * 2)
  const line = (key: 'lb' | 'avg') => points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p[key]).toFixed(1)}`).join(' ')
  return (
    <svg viewBox={`0 0 ${w} ${h}`} style={{ width: '100%', marginTop: 14 }} role="img" aria-label="Weight trend">
      {points.map((p, i) => <circle key={p.date} cx={x(i)} cy={y(p.lb)} r={2.2} fill="#596176" />)}
      <path d={line('avg')} fill="none" stroke="#c6ff3d" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
      <text x={w - pad} y={h - 2} textAnchor="end" fontSize="9" fill="#596176">dots: daily · line: 7-day average</text>
    </svg>
  )
}
