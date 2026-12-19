import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { CHECKIN_FIELDS, db, sumEntries, type CheckinKey } from '../lib/db'
import { COMPOUND_BY_ID } from '../lib/compounds'
import { compoundCounts, findLeads } from '../lib/detective'
import { fmt } from '../lib/nutrients'
import { useApp } from '../lib/store'
import { prettyDate, shiftDate, todayStr } from '../lib/util'
import { CompoundChips } from '../components/ui'

const DOT_COLORS = ['#ff4d4d', '#ff8a4d', '#ffb547', '#b8f04a', '#c6ff3d']
const UNLOCK_AT = 7

export function Detective({ date }: { date: string }) {
  const { toast } = useApp()
  const day = date
  const checkin = useLiveQuery(() => db.checkins.get(day), [day])
  const allCheckins = useLiveQuery(() => db.checkins.toArray(), []) ?? []
  const since = shiftDate(todayStr(), -60)
  const entries = useLiveQuery(() => db.entries.where('date').aboveOrEqual(since).toArray(), [since]) ?? []
  const [symptoms, setSymptoms] = useState<string | null>(null)

  const ratings = checkin?.ratings ?? {}

  async function rate(key: CheckinKey, value: number) {
    const prev = await db.checkins.get(day)
    await db.checkins.put({
      date: day,
      ratings: { ...(prev?.ratings ?? {}), [key]: value },
      symptoms: prev?.symptoms,
      notes: prev?.notes,
      updatedAt: new Date().toISOString(),
    })
  }

  async function saveSymptoms() {
    const prev = await db.checkins.get(day)
    await db.checkins.put({ date: day, ratings: prev?.ratings ?? {}, symptoms: symptoms ?? '', updatedAt: new Date().toISOString() })
    setSymptoms(null)
    toast('Saved')
  }

  const last14 = Array.from({ length: 14 }, (_, i) => shiftDate(todayStr(), i - 13))
  const checkinDates = new Set(allCheckins.map((c) => c.date))
  const leads = findLeads(entries, allCheckins)
  const weekEntries = entries.filter((e) => e.date > shiftDate(todayStr(), -7))
  const weekCounts = compoundCounts(weekEntries)
  const weekIds = Object.keys(weekCounts).sort((a, b) => weekCounts[b] - weekCounts[a])
  const fieldLabel = (k: CheckinKey) => CHECKIN_FIELDS.find((f) => f.key === k)?.label ?? k

  async function copySummary() {
    const days = Array.from({ length: 30 }, (_, i) => shiftDate(todayStr(), -i)).reverse()
    const lines = days.map((d) => {
      const list = entries.filter((e) => e.date === d)
      const c = allCheckins.find((x) => x.date === d)
      if (!list.length && !c) return null
      const tot = sumEntries(list)
      const comps = [...new Set(list.flatMap((e) => e.food.compounds))].map((id) => COMPOUND_BY_ID[id]?.label ?? id)
      const foods = list.map((e) => `${e.food.name} (${Math.round(e.grams)} g)`).join('; ')
      const r = c ? CHECKIN_FIELDS.map((f) => (c.ratings[f.key] ? `${f.label} ${c.ratings[f.key]}/5` : null)).filter(Boolean).join(', ') : 'no check-in'
      return `${d}: ${fmt(tot.kcal)} kcal, P${fmt(tot.protein)} C${fmt(tot.carbs)} F${fmt(tot.fat)} | compounds: ${comps.join(', ') || 'none'} | feel: ${r}${c?.symptoms ? ` | symptoms: ${c.symptoms}` : ''}\n  foods: ${foods || 'none logged'}`
    }).filter(Boolean)
    const text = `My food + how-I-felt log, last 30 days (ratings 1 = worst, 5 = best). Look for patterns between what I ate and how I felt; treat them as leads, not proof.\n\n${lines.join('\n')}`
    await navigator.clipboard.writeText(text)
    toast('Copied. Paste it into Claude.')
  }

  return (
    <>
      <div className="topbar"><h1>Detective</h1></div>

      <div className="card">
        <h2>Check-in <small>{prettyDate(day)} · 5 = best</small></h2>
        {CHECKIN_FIELDS.map((f) => (
          <div className="rate" key={f.key}>
            <div className="lab"><b>{f.label}</b><span>{f.low} → {f.high}</span></div>
            <div className="dots">
              {[1, 2, 3, 4, 5].map((n) => (
                <button key={n} className={ratings[f.key] === n ? 'on' : ''}
                  style={ratings[f.key] === n ? { background: DOT_COLORS[n - 1] } : undefined}
                  onClick={() => rate(f.key, n)}>{n}</button>
              ))}
            </div>
          </div>
        ))}
        <div className="field" style={{ marginBottom: 0 }}>
          <label>Symptoms or anything unusual</label>
          <textarea rows={2} placeholder="e.g. bloated after lunch, headache at 4pm"
            value={symptoms ?? checkin?.symptoms ?? ''} onChange={(e) => setSymptoms(e.target.value)} />
          {symptoms !== null ? <button className="btn small" style={{ marginTop: 8 }} onClick={saveSymptoms}>Save</button> : null}
        </div>
      </div>

      <div className="card">
        <h2>Check-in streak <small>last 14 days</small></h2>
        <div className="streak">{last14.map((d) => <i key={d} className={checkinDates.has(d) ? 'on' : ''} />)}</div>
      </div>

      <div className="card">
        <h2>Leads <small>patterns, not proof</small></h2>
        {allCheckins.length < UNLOCK_AT ? (
          <>
            <div className="empty">Pattern finder unlocks after {UNLOCK_AT} check-ins with food logged.</div>
            <div style={{ marginTop: 10 }} className="track"><div className="fill" style={{ width: `${(allCheckins.length / UNLOCK_AT) * 100}%`, background: '#c6ff3d' }} /></div>
            <div className="hint num">{allCheckins.length} / {UNLOCK_AT}</div>
          </>
        ) : leads.length ? (
          leads.map((l) => (
            <div className="lead" key={`${l.compound}-${l.field}`}>
              <div className="t">{COMPOUND_BY_ID[l.compound]?.label ?? l.compound} → lower {fieldLabel(l.field).toLowerCase()}</div>
              <div className="s num">
                {fieldLabel(l.field)} averaged {l.exposedAvg.toFixed(1)} on {l.exposedDays} days with it (same or previous day) vs {l.cleanAvg.toFixed(1)} on {l.cleanDays} days without.
                To test it: cut it for 2 weeks, then bring it back.
              </div>
            </div>
          ))
        ) : (
          <div className="empty">No strong patterns yet. Keep logging; this gets sharper every week.</div>
        )}
      </div>

      <div className="card">
        <h2>Noted this week</h2>
        <CompoundChips ids={weekIds} counts={weekCounts} />
      </div>

      <button className="btn ghost" onClick={copySummary}>Copy 30-day summary for Claude</button>
    </>
  )
}
