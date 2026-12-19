import { useMemo, useState } from 'react'
import type { FoodItem, Serving } from '../lib/foods'
import { MEALS, MEAL_LABEL, db, logFood, type LogEntry, type Meal } from '../lib/db'
import { MICRO_KEYS, META, fmt, scale } from '../lib/nutrients'
import { useApp } from '../lib/store'
import { CompoundChips, MacroStats, Sheet } from './ui'

const SOURCE_LABEL = { usda: 'USDA', off: 'Open Food Facts', ai: 'Photo AI estimate', custom: 'Custom' } as const

interface Props {
  food: FoodItem
  date: string
  meal: Meal
  onClose: () => void
  onDone: () => void
  /** when editing an existing log entry */
  entry?: LogEntry
}

export function FoodDetail({ food, date, meal: initialMeal, onClose, onDone, entry }: Props) {
  const { targets, toast } = useApp()
  const options: Serving[] = useMemo(() => {
    const list = [...food.servings]
    if (!list.some((s) => s.grams === 100)) list.push({ label: '100 g', grams: 100 })
    list.push({ label: '1 g', grams: 1 })
    return list
  }, [food])

  const startIdx = entry ? options.length - 1 : 0
  const [idx, setIdx] = useState(startIdx)
  const [qtyText, setQtyText] = useState(entry ? String(Math.round(entry.grams)) : '1')
  const [meal, setMeal] = useState<Meal>(entry?.meal ?? initialMeal)
  const [showIngr, setShowIngr] = useState(false)

  const qty = Math.max(0, parseFloat(qtyText) || 0)
  const grams = options[idx].grams * qty
  const n = scale(food.per100, grams)

  const coverage = MICRO_KEYS.map((k) => {
    const t = targets.targets[k]
    const v = n[k]
    return t && v ? { k, pct: v / t.goal } : null
  })
    .filter((x): x is { k: (typeof MICRO_KEYS)[number]; pct: number } => !!x && x.pct >= 0.05)
    .sort((a, b) => b.pct - a.pct)
    .slice(0, 6)

  async function save() {
    if (!(grams > 0)) return
    const label = options[idx].grams === 1 ? `${Math.round(grams)} g` : qty === 1 ? options[idx].label : `${qty} × ${options[idx].label}`
    if (entry?.id) {
      await db.entries.update(entry.id, { grams, meal, servingLabel: label })
      toast('Updated')
    } else {
      await logFood(food, grams, meal, date, label)
      toast(`Logged ${fmt(n.kcal)} kcal`)
    }
    onDone()
  }

  async function remove() {
    if (entry?.id) {
      await db.entries.delete(entry.id)
      toast('Removed')
      onDone()
    }
  }

  return (
    <Sheet onClose={onClose}>
      <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
        {food.imageUrl ? <img src={food.imageUrl} alt="" style={{ width: 54, height: 54, borderRadius: 12, objectFit: 'cover' }} /> : null}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 700, lineHeight: 1.2 }}>{food.name}</div>
          <div style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>
            {food.brand ? `${food.brand} · ` : ''}{SOURCE_LABEL[food.source]}
          </div>
        </div>
      </div>
      <div style={{ marginTop: 10 }}>
        {food.nova ? <span className={`badge nova${food.nova}`}>NOVA {food.nova}</span> : null}
        {food.dataType ? <span className="badge">{food.dataType}</span> : null}
      </div>

      <div className="field" style={{ marginTop: 16 }}>
        <label>Amount</label>
        <div className="inline">
          <input
            inputMode="decimal" value={qtyText} onChange={(e) => setQtyText(e.target.value)}
            style={{ flex: '0 0 96px', textAlign: 'center', fontWeight: 700 }} aria-label="Quantity"
          />
          <select
            value={idx}
            onChange={(e) => {
              const i = Number(e.target.value)
              if (options[i].grams === 1 && options[idx].grams !== 1) setQtyText(String(Math.round(grams) || 100))
              else if (options[i].grams !== 1 && options[idx].grams === 1) setQtyText('1')
              setIdx(i)
            }}
          >
            {options.map((s, i) => (
              <option key={i} value={i}>{s.grams === 1 ? 'grams' : `${s.label}${s.grams !== 100 ? ` (${fmt(s.grams)} g)` : ''}`}</option>
            ))}
          </select>
        </div>
        <div className="hint num">{fmt(grams)} g total</div>
      </div>

      <MacroStats n={n} />

      {coverage.length ? (
        <div className="card" style={{ padding: 14 }}>
          <h2>Top micros <small>% of daily target</small></h2>
          <div className="chips">
            {coverage.map((c) => (
              <span key={c.k} className="chip" style={c.pct >= 0.2 ? { borderColor: '#4a5d1c', color: '#dfff9a' } : undefined}>
                {META[c.k].short} <b>{Math.round(c.pct * 100)}%</b>
              </span>
            ))}
          </div>
        </div>
      ) : null}

      <div className="card" style={{ padding: 14 }}>
        <h2>Noted in this food</h2>
        <CompoundChips ids={food.compounds} />
        {food.ingredientsText ? (
          <button className="hint" style={{ marginTop: 10, textAlign: 'left' }} onClick={() => setShowIngr(!showIngr)}>
            {showIngr ? food.ingredientsText : 'Show ingredients ›'}
          </button>
        ) : null}
        {food.note ? <div className="hint">{food.note}</div> : null}
      </div>

      <div className="field">
        <label>Meal</label>
        <div className="seg" style={{ marginBottom: 0 }}>
          {MEALS.map((m) => (
            <button key={m} className={m === meal ? 'on' : ''} onClick={() => setMeal(m)}>{MEAL_LABEL[m]}</button>
          ))}
        </div>
      </div>

      <button className="btn" onClick={save} disabled={!(grams > 0)}>
        {entry ? 'Save changes' : `Add to ${MEAL_LABEL[meal]}`}
      </button>
      {entry ? (
        <button className="btn danger" style={{ marginTop: 10 }} onClick={remove}>Remove from log</button>
      ) : null}
    </Sheet>
  )
}
