import { Supplements } from './Supplements'
import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { MEALS, MEAL_LABEL, db, entryNutrients, sumEntries, type LogEntry, type Meal } from '../lib/db'
import { META, NUTRIENTS, fmt, type NutrientKey } from '../lib/nutrients'
import { percent, status, type Target } from '../lib/targets'
import { useApp } from '../lib/store'
import { prettyDate, shiftDate, todayStr } from '../lib/util'
import { Bar, CompoundChips, Ring, STATUS_COLOR } from '../components/ui'
import { FoodDetail } from '../components/FoodDetail'

const MACROS: { key: NutrientKey; color: string }[] = [
  { key: 'protein', color: '#3dd6ff' },
  { key: 'carbs', color: '#ffb547' },
  { key: 'fat', color: '#ff5c8a' },
  { key: 'fiber', color: '#39e58c' },
]

const GROUPS: { title: string; keys: NutrientKey[] }[] = [
  { title: 'Minerals', keys: NUTRIENTS.filter((n) => n.group === 'mineral').map((n) => n.key) },
  { title: 'Vitamins', keys: NUTRIENTS.filter((n) => n.group === 'vitamin').map((n) => n.key) },
  { title: 'Fats & limits', keys: ['omega3', 'satFat', 'addedSugar', 'cholesterol', 'caffeine'] },
]

const CONF_LABEL = { standard: 'Standard', adjusted: 'Adjusted to you', experimental: 'Experimental', lab: 'Your number' } as const

interface Props {
  date: string
  setDate: (d: string) => void
  onAdd: (meal?: Meal) => void
  onCheckin: () => void
}

export function Today({ date, setDate, onAdd, onCheckin }: Props) {
  const { targets } = useApp()
  const entries = useLiveQuery(() => db.entries.where('date').equals(date).toArray(), [date]) ?? []
  const checkin = useLiveQuery(() => db.checkins.get(date), [date])
  const [editing, setEditing] = useState<LogEntry | null>(null)
  const [openMicro, setOpenMicro] = useState<NutrientKey | null>(null)

  const totals = sumEntries(entries)
  const kcalT = targets.targets.kcal
  const microKeys = [...GROUPS[0].keys, ...GROUPS[1].keys, 'omega3' as NutrientKey]
  const microHit = microKeys.filter((k) => {
    const t = targets.targets[k]
    return t && status(t, totals[k] ?? 0) === 'hit'
  }).length

  const counts: Record<string, number> = {}
  for (const e of entries) for (const c of e.food.compounds) counts[c] = (counts[c] ?? 0) + 1
  const compoundIds = Object.keys(counts)

  const isToday = date === todayStr()

  return (
    <>
      <div className="topbar">
        <h1>{prettyDate(date)}</h1>
        <div className="datebtn">
          <button aria-label="Previous day" onClick={() => setDate(shiftDate(date, -1))}>‹</button>
          {!isToday ? <button aria-label="Back to today" onClick={() => setDate(todayStr())} style={{ width: 'auto', padding: '0 10px', fontSize: 13 }}>Today</button> : null}
          <button aria-label="Next day" onClick={() => setDate(shiftDate(date, 1))}>›</button>
        </div>
      </div>

      <div className="card">
        <div className="hero">
          <Ring value={totals.kcal ?? 0} goal={kcalT?.goal ?? 2000} />
          <div>
            {MACROS.map(({ key, color }) => {
              const t = targets.targets[key]
              const v = totals[key] ?? 0
              return (
                <div className="macro" key={key}>
                  <div className="row">
                    <b>{META[key].label}</b>
                    <span className="num">{fmt(v)} / {t ? fmt(t.goal) : '–'} g</span>
                  </div>
                  <Bar pct={t ? percent(t, v) : 0} color={t && v > (t.max ?? Infinity) ? '#ff4d4d' : color} />
                </div>
              )
            })}
          </div>
        </div>
        <div className="hint num" style={{ marginTop: 12, textAlign: 'center' }}>
          {fmt(totals.kcal ?? 0)} eaten · goal {fmt(kcalT?.goal)} kcal
        </div>
      </div>

      {isToday && !checkin ? (
        <button className="card" style={{ width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 12 }} onClick={onCheckin}>
          <span style={{ fontSize: 26 }}>🔎</span>
          <span style={{ flex: 1 }}>
            <b style={{ display: 'block' }}>20-second check-in</b>
            <span className="hint" style={{ marginTop: 2, display: 'block' }}>How you feel today feeds the Food Detective.</span>
          </span>
          <span style={{ color: 'var(--lime)', fontSize: 22 }}>›</span>
        </button>
      ) : null}

      <div className="card">
        <h2>
          Micronutrients
          <span className="score"><b className="num">{microHit}</b><small>of {microKeys.length} hit</small></span>
        </h2>
        {GROUPS.map((g) => (
          <div className="microgroup" key={g.title}>
            <h3>{g.title}</h3>
            {g.keys.map((k) => {
              const t = targets.targets[k]
              if (!t) return null
              const v = totals[k] ?? 0
              const st = status(t, v)
              const pct = percent(t, v)
              return (
                <div key={k}>
                  <button className="micro" onClick={() => setOpenMicro(openMicro === k ? null : k)}>
                    <span className="name">{META[k].label}</span>
                    <Bar pct={t.kind === 'limit' ? v / (t.max ?? t.goal) : pct} color={STATUS_COLOR[st]} />
                    <span className={`pct num st-${st}`}>
                      {t.kind === 'limit' || t.kind === 'track' ? `${fmt(v)} ${META[k].unit}` : `${Math.round(pct * 100)}%`}
                    </span>
                  </button>
                  {openMicro === k ? <MicroWhy t={t} v={v} /> : null}
                </div>
              )
            })}
          </div>
        ))}
        <div className="legend">
          <span><i style={{ background: STATUS_COLOR.hit }} />Hit</span>
          <span><i style={{ background: STATUS_COLOR.close }} />Close</span>
          <span><i style={{ background: STATUS_COLOR.low }} />Low</span>
          <span><i style={{ background: STATUS_COLOR.over }} />Over limit</span>
          <span>Tap any row for its target</span>
        </div>
      </div>

      <div className="card">
        <h2>Noted today <small>logged, not judged</small></h2>
        {compoundIds.length ? <CompoundChips ids={compoundIds} counts={counts} /> : <div className="empty">Sweeteners, additives and triggers you eat show up here.</div>}
      </div>

      <Supplements key={date} date={date} entries={entries} />

      {MEALS.map((m) => {
        const list = entries.filter((e) => !e.doseNutrients && e.meal === m).sort((a, b) => a.at.localeCompare(b.at))
        const kcal = sumEntries(list).kcal ?? 0
        return (
          <div className="card meal" key={m}>
            <h2>
              <span>{MEAL_LABEL[m]} {kcal ? <small className="num">· {fmt(kcal)} kcal</small> : null}</span>
              <button aria-label={`Add to ${MEAL_LABEL[m]}`} onClick={() => onAdd(m)}>+</button>
            </h2>
            {list.length ? list.map((e) => {
              const n = entryNutrients(e)
              return (
                <button className="entry" key={e.id} onClick={() => setEditing(e)}>
                  <div className="info">
                    <div className="t">{e.food.name}</div>
                    <div className="s num">{e.servingLabel ?? `${fmt(e.grams)} g`} · P {fmt(n.protein ?? 0)} · C {fmt(n.carbs ?? 0)} · F {fmt(n.fat ?? 0)}</div>
                  </div>
                  <div className="k num">{fmt(n.kcal)}</div>
                </button>
              )
            }) : <div className="empty">Nothing yet</div>}
          </div>
        )
      })}

      {editing ? (
        <FoodDetail
          food={editing.food} date={date} meal={editing.meal} entry={editing}
          onClose={() => setEditing(null)} onDone={() => setEditing(null)}
        />
      ) : null}
    </>
  )
}

function MicroWhy({ t, v }: { t: Target; v: number }) {
  const unit = META[t.key].unit
  return (
    <div className="hint" style={{ margin: '2px 0 10px', background: '#171b24', padding: 10, borderRadius: 10 }}>
      <b className={`conf-${t.confidence}`}>{CONF_LABEL[t.confidence]}</b> · today {fmt(v, unit)} of {t.kind === 'limit' ? 'max ' : ''}{fmt(t.goal, unit)}
      {t.max && t.kind !== 'limit' ? ` · upper limit ${fmt(t.max, unit)}` : ''}
      <br />{t.why}
    </div>
  )
}
