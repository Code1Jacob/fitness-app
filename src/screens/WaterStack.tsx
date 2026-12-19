import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, type LogEntry } from '../lib/db'
import { COMPOUNDS } from '../lib/compounds'
import { NUTRIENTS, type Nutrients } from '../lib/nutrients'
import { useApp } from '../lib/store'
import { missingDoses, waterGoal, type Supplement } from '../lib/stack'

const stackKey = 'supplementStack'

export function WaterStack({ date, entries }: { date: string; entries: LogEntry[] }) {
  const { profile, toast } = useApp()
  const key = 'water:' + date
  const water = useLiveQuery(async () => (await db.settings.get(key))?.value as number[] | undefined, [key]) ?? []
  const stack = useLiveQuery(async () => (await db.settings.get(stackKey))?.value as Supplement[] | undefined) ?? []
  const [draft, setDraft] = useState<Supplement | null>(null)
  const oz = water.reduce((a, b) => a + b, 0)
  const logged = entries.filter(e => e.doseNutrients && e.date === date)
  const pending = missingDoses(stack, logged, date).length

  function changeWater(amount?: number) {
    return db.transaction('rw', db.settings, async () => {
      const current = ((await db.settings.get(key))?.value as number[] | undefined) ?? []
      await db.settings.put({ key, value: amount ? [...current, amount] : current.slice(0, -1) })
    })
  }

  async function logStack() {
    await db.transaction('rw', db.entries, async () => {
      const day = await db.entries.where('date').equals(date).toArray()
      await db.entries.bulkAdd(missingDoses(stack, day, date))
    })
    toast('Stack logged')
  }

  async function save(value: Supplement[]) {
    await db.settings.put({ key: stackKey, value })
    setDraft(null)
  }

  return <>
    <section className="card">
      <h2>Water <small>{oz} oz</small></h2>
      <b className="num">{(oz * 0.02957353).toFixed(2)} / {waterGoal(profile).toFixed(2)} L</b>
      <p className="hint">Adjusted to you &middot; {profile.sex === 'male' ? '3.0' : '2.2'} L plus 0.5 L per training hour averaged over the week.</p>
      <div className="row2">
        {[8, 16].map(n => <button className="btn ghost" key={n} onClick={() => changeWater(n)}>+{n} oz</button>)}
      </div>
      {water.length > 0 && <button className="btn ghost" onClick={() => changeWater()}>Undo last drink</button>}
    </section>
    <section className="card">
      <h2>Supplements</h2>
      {stack.map(s => <button key={s.id} className="btn ghost" onClick={() => setDraft(s)}>
        {s.name} &middot; {s.dose} &middot; Edit
      </button>)}
      {stack.length > 0 && <button className="btn" disabled={!pending} onClick={logStack}>
        {pending ? 'Log stack (' + pending + ')' : 'Stack logged'}
      </button>}
      {logged.map(e => <button key={e.id} className="btn ghost" onClick={() => db.entries.delete(e.id!)}>
        Undo {e.food.name} &middot; {e.servingLabel}
      </button>)}
      {!draft ? <button className="btn ghost" onClick={() => setDraft({
        id: 'supplement:' + crypto.randomUUID(), name: '', dose: '', compounds: [], nutrients: {},
      })}>+ Add supplement</button> :
        <form className="field" key={draft.id} onSubmit={e => {
          e.preventDefault()
          const data = new FormData(e.currentTarget)
          const nutrients: Nutrients = {}
          for (const { key } of NUTRIENTS) {
            const amount = Number(data.get(key))
            if (amount > 0 && Number.isFinite(amount)) nutrients[key] = amount
          }
          const name = String(data.get('name')).trim()
          const dose = String(data.get('dose')).trim()
          if (!name || !dose) return toast('Enter a name and dose')
          const item = { ...draft, name, dose, nutrients, compounds: data.getAll('compound').map(String) }
          void save([...stack.filter(s => s.id !== item.id), item])
        }}>
          <label>Name<input name="name" required defaultValue={draft.name} placeholder="Vitamin D3" /></label>
          <label>Dose<input name="dose" required defaultValue={draft.dose} placeholder="1 tablet" /></label>
          <details>
            <summary>Nutrients per dose</summary>
            {NUTRIENTS.map(n => <label key={n.key}>{n.label} ({n.unit})
              <input name={n.key} type="number" inputMode="decimal" min="0" step="any" defaultValue={draft.nutrients[n.key]} />
            </label>)}
          </details>
          <details>
            <summary>Compounds</summary>
            {COMPOUNDS.map(c => <label key={c.id} style={{ display: 'block', padding: '10px 0' }}>
              <input type="checkbox" style={{ width: 'auto' }} name="compound" value={c.id}
                defaultChecked={draft.compounds.includes(c.id)} /> {c.label}
            </label>)}
          </details>
          <button className="btn">Save supplement</button>
          <button type="button" className="btn ghost" onClick={() => setDraft(null)}>Cancel</button>
          {stack.some(s => s.id === draft.id) && <button type="button" className="btn ghost"
            onClick={() => save(stack.filter(s => s.id !== draft.id))}>Remove from stack</button>}
        </form>}
    </section>
  </>
}
