import { fillMicros, photoMatches } from '../lib/photo'
import { useEffect, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { BarcodeDetector, prepareZXingModule } from 'barcode-detector/ponyfill'
import wasmUrl from 'zxing-wasm/reader/zxing_reader.wasm?url'
import { analyzePhoto, compressImage, lookupBarcode, searchFoods, usdaDetail, type PhotoItem, type SearchMode } from '../lib/api'
import { MEALS, MEAL_LABEL, db, logFood, type Meal } from '../lib/db'
import { dedupeServings, type FoodItem } from '../lib/foods'
import { fmt, scale } from '../lib/nutrients'
import { useApp } from '../lib/store'
import { FoodDetail } from '../components/FoodDetail'
import { CompoundChips, MacroStats } from '../components/ui'

prepareZXingModule({
  overrides: {
    locateFile: (path: string, prefix: string) => (path.endsWith('.wasm') ? wasmUrl : prefix + path),
  },
})

type Tab = 'search' | 'scan' | 'photo' | 'recent' | 'quick'
const TABS: { id: Tab; label: string }[] = [
  { id: 'search', label: 'Search' },
  { id: 'scan', label: 'Scan' },
  { id: 'photo', label: 'Photo' },
  { id: 'recent', label: 'Recent' },
  { id: 'quick', label: 'Quick' },
]

interface Props {
  date: string
  meal: Meal
  onClose: () => void
  initialTab?: Tab
}

export function AddFood({ date, meal, onClose, initialTab = 'search' }: Props) {
  const [tab, setTab] = useState<Tab>(initialTab)
  const [picked, setPicked] = useState<FoodItem | null>(null)

  return (
    <div className="panel">
      <div className="panel-inner">
        <div className="panel-head">
          <h1>Add to {MEAL_LABEL[meal]}</h1>
          <button className="close" aria-label="Close" onClick={onClose}>✕</button>
        </div>
        <div className="seg">
          {TABS.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>{t.label}</button>
          ))}
        </div>
        {tab === 'search' && <SearchTab onPick={setPicked} />}
        {tab === 'scan' && <ScanTab onPick={setPicked} />}
        {tab === 'photo' && <PhotoTab date={date} meal={meal} onDone={onClose} />}
        {tab === 'recent' && <RecentTab onPick={setPicked} />}
        {tab === 'quick' && <QuickTab date={date} meal={meal} onDone={onClose} />}
      </div>
      {picked ? (
        <FoodDetail food={picked} date={date} meal={meal} onClose={() => setPicked(null)} onDone={onClose} />
      ) : null}
    </div>
  )
}

/* ---------------- Search ---------------- */

function SearchTab({ onPick }: { onPick: (f: FoodItem) => void }) {
  const [q, setQ] = useState('')
  const [mode, setMode] = useState<SearchMode>('basic')
  const [results, setResults] = useState<FoodItem[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [opening, setOpening] = useState<string | null>(null)

  useEffect(() => {
    const text = q.trim()
    if (text.length < 2) { setResults(null); return }
    let alive = true
    const t = setTimeout(async () => {
      setLoading(true); setError('')
      try {
        const r = await searchFoods(text, mode)
        if (alive) setResults(r)
      } catch (e) {
        if (alive) setError((e as Error).message)
      } finally {
        if (alive) setLoading(false)
      }
    }, 650)
    return () => { alive = false; clearTimeout(t) }
  }, [q, mode])

  async function open(f: FoodItem) {
    if (f.source !== 'usda' || f.dataType === 'Branded') return onPick(f)
    setOpening(f.id)
    try {
      const full = await usdaDetail(f.id.replace('usda:', ''))
      onPick({ ...f, servings: dedupeServings([...full.servings, ...f.servings]) })
    } catch {
      onPick(f)
    } finally {
      setOpening(null)
    }
  }

  return (
    <>
      <input autoFocus placeholder="Search foods: eggs, chicken thigh, oats…" value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" />
      <div className="chips" style={{ margin: '10px 0 14px' }}>
        <button className={`chip ${mode === 'basic' ? 'sel' : ''}`} onClick={() => setMode('basic')}>Basic foods</button>
        <button className={`chip ${mode === 'brands' ? 'sel' : ''}`} onClick={() => setMode('brands')}>Brands & restaurants</button>
      </div>
      {error ? <div className="err">{error}</div> : null}
      {loading ? <div className="loading"><span className="spinner" />Searching USDA…</div> : null}
      {results?.length === 0 && !loading ? <div className="empty">No matches. Try simpler words, or switch to Brands.</div> : null}
      {results?.map((f) => (
        <button className="result" key={f.id} onClick={() => open(f)}>
          <div className="info">
            <div className="t">{f.name}</div>
            <div className="s">{f.brand ? `${f.brand} · ` : ''}per 100 g · P {fmt(f.per100.protein)} C {fmt(f.per100.carbs)} F {fmt(f.per100.fat)}</div>
          </div>
          <div className="k num">{opening === f.id ? <span className="spinner" /> : <>{fmt(f.per100.kcal)}<small>kcal</small></>}</div>
        </button>
      ))}
    </>
  )
}

/* ---------------- Barcode scan ---------------- */

const FORMATS = ['ean_13', 'ean_8', 'upc_a', 'upc_e', 'code_128'] as const

function ScanTab({ onPick }: { onPick: (f: FoodItem) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [camError, setCamError] = useState('')
  const [status, setStatus] = useState<'scanning' | 'looking' | 'notfound' | 'idle'>('scanning')
  const [code, setCode] = useState('')
  const [manual, setManual] = useState('')
  const stopRef = useRef<() => void>(() => {})

  async function lookup(c: string) {
    setCode(c)
    setStatus('looking')
    const food = await lookupBarcode(c)
    if (food) {
      setStatus('idle')
      onPick(food)
    } else {
      setStatus('notfound')
    }
  }

  useEffect(() => {
    let stream: MediaStream | null = null
    let timer = 0
    let stopped = false
    const detector = new BarcodeDetector({ formats: [...FORMATS] })
    stopRef.current = () => {
      stopped = true
      clearTimeout(timer)
      stream?.getTracks().forEach((t) => t.stop())
    }
    ;(async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } },
          audio: false,
        })
        const v = videoRef.current
        if (!v || stopped) return
        v.srcObject = stream
        await v.play()
        const tick = async () => {
          if (stopped) return
          try {
            if (v.readyState >= 2) {
              const found = await detector.detect(v)
              const hit = found.find((b) => /^\d{8,14}$/.test(b.rawValue))
              if (hit) {
                stopRef.current()
                lookup(hit.rawValue)
                return
              }
            }
          } catch {
            /* keep trying */
          }
          timer = window.setTimeout(tick, 220)
        }
        tick()
      } catch (e) {
        setCamError((e as Error).name === 'NotAllowedError'
          ? 'Camera blocked. Allow camera access for this app in Settings, or type the barcode below.'
          : 'Camera not available here. Take a photo of the barcode or type it below.')
      }
    })()
    return () => stopRef.current()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  async function fromPhoto(file: File) {
    setStatus('looking')
    try {
      const bmp = await createImageBitmap(file)
      const detector = new BarcodeDetector({ formats: [...FORMATS] })
      const found = await detector.detect(bmp)
      if (found[0]) return lookup(found[0].rawValue)
      setStatus('notfound'); setCode('')
    } catch {
      setStatus('notfound'); setCode('')
    }
  }

  return (
    <>
      {!camError && status === 'scanning' ? (
        <div className="scanbox">
          <video ref={videoRef} playsInline muted />
          <div className="frame" />
          <div className="laser" />
        </div>
      ) : null}
      {camError ? <div className="err">{camError}</div> : null}
      {status === 'looking' ? <div className="loading"><span className="spinner" />Looking up {code || 'barcode'}…</div> : null}
      {status === 'notfound' ? (
        <div className="err">
          {code ? `No nutrition data found for ${code}.` : 'Couldn’t read a barcode in that photo.'} Try search, or log it with Photo or Quick.
        </div>
      ) : null}
      <label className="btn ghost" style={{ marginBottom: 10 }}>
        Read barcode from a photo
        <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files?.[0] && fromPhoto(e.target.files[0])} />
      </label>
      <form className="inline" onSubmit={(e) => { e.preventDefault(); if (manual.trim()) lookup(manual.trim()) }}>
        <input inputMode="numeric" placeholder="Or type the barcode number" value={manual} onChange={(e) => setManual(e.target.value)} />
        <button className="btn small" type="submit" style={{ flex: 'none' }}>Go</button>
      </form>
      <div className="hint">Data from Open Food Facts (ingredients, additives, processing level), with USDA as backup.</div>
    </>
  )
}

/* ---------------- Photo AI ---------------- */

interface EditablePhotoItem extends PhotoItem {
  matches: FoodItem[]
  choice: number
  keep: boolean
}

function PhotoTab({ date, meal: initialMeal, onDone }: { date: string; meal: Meal; onDone: () => void }) {
  const { toast } = useApp()
  const [preview, setPreview] = useState<string | null>(null)
  const [b64, setB64] = useState<string | null>(null)
  const [hint, setHint] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [items, setItems] = useState<EditablePhotoItem[] | null>(null)
  const [summary, setSummary] = useState('')
  const [meal, setMeal] = useState<Meal>(initialMeal)

  async function pick(file: File) {
    setError(''); setItems(null)
    setPreview(URL.createObjectURL(file))
    try {
      setB64(await compressImage(file))
    } catch {
      setError('Could not read that image.')
    }
  }

  async function analyze() {
    if (!b64) return
    setLoading(true); setError('')
    try {
      const r = await analyzePhoto(b64, hint)
      setItems(await Promise.all(r.items.map(async i => ({
        ...i, keep: true, matches: await photoMatches(i.name), choice: 0,
      }))))
      setSummary(r.summary ?? '')
      if (!r.items.length) setError('No food found in that photo.')
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setLoading(false)
    }
  }

  function setGrams(i: number, g: number) {
    setItems((list) => list && list.map((it, j) => (j === i ? { ...it, grams: Math.max(0, Math.round(g)) } : it)))
  }

  async function addAll() {
    if (!items) return
    const keep = items.filter((i) => i.keep && i.grams > 0)
    for (const it of keep) {
      const food: FoodItem = {
        id: `ai:${crypto.randomUUID()}`,
        source: 'ai',
        name: it.name,
        per100: fillMicros(it.per100, it.matches[it.choice]),
        servings: [],
        compounds: it.compounds,
        note: it.note,
      }
      await logFood(food, it.grams, meal, date, `${it.grams} g (photo estimate)`)
    }
    toast(`Logged ${keep.length} item${keep.length === 1 ? '' : 's'}`)
    onDone()
  }

  const total = items?.filter((i) => i.keep).reduce((s, i) => s + (scale(i.per100, i.grams).kcal ?? 0), 0) ?? 0

  return (
    <>
      {!preview ? (
        <>
          <label className="photo-drop">
            <span style={{ fontSize: 34 }}>📸</span>
            <b>Snap your meal</b>
            Get every item, portion, macro and micro estimated
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
          </label>
          <label className="btn ghost" style={{ marginTop: 10 }}>
            Choose from library
            <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && pick(e.target.files[0])} />
          </label>
        </>
      ) : (
        <img className="preview" src={preview} alt="Meal" />
      )}

      {preview && !items ? (
        <>
          <div className="field" style={{ marginTop: 4 }}>
            <label>Anything the photo can’t show? (optional)</label>
            <input placeholder="e.g. cooked in butter, 2 eggs, protein shake with oat milk" value={hint} onChange={(e) => setHint(e.target.value)} />
          </div>
          {loading ? (
            <div className="loading"><span className="spinner" />Analyzing every item…</div>
          ) : (
            <div className="row2">
              <button className="btn ghost" onClick={() => { setPreview(null); setB64(null) }}>Retake</button>
              <button className="btn" onClick={analyze} disabled={!b64}>Analyze</button>
            </div>
          )}
        </>
      ) : null}

      {error ? <div className="err" style={{ marginTop: 12 }}>{error}</div> : null}

      {items?.length ? (
        <>
          {summary ? <div className="hint" style={{ marginBottom: 10 }}>{summary}</div> : null}
          {items.map((it, i) => {
            const n = scale(fillMicros(it.per100, it.matches[it.choice]), it.grams)
            const confColor = it.confidence >= 0.7 ? '#c6ff3d' : it.confidence >= 0.4 ? '#ffb547' : '#ff6b6b'
            return (
              <div className="photoitem" key={i} style={{ opacity: it.keep ? 1 : 0.4 }}>
                <div className="top">
                  <div>
                    <div className="t">{it.name}</div>
                    <div className="s num">{fmt(n.kcal)} kcal · P {fmt(n.protein)} · C {fmt(n.carbs)} · F {fmt(n.fat)}</div>
                  </div>
                  <span className="conf" style={{ color: confColor }}>{Math.round(it.confidence * 100)}% sure</span>
                </div>
                <div className="stepper">
                  <button onClick={() => setGrams(i, it.grams * 0.9)}>−</button>
                  <input inputMode="numeric" value={it.grams} onChange={(e) => setGrams(i, Number(e.target.value) || 0)} />
                  <span className="hint" style={{ margin: 0 }}>g</span>
                  <button onClick={() => setGrams(i, it.grams * 1.1)}>+</button>
                  <button style={{ marginLeft: 'auto', width: 'auto', padding: '0 12px', fontSize: 13 }}
                    onClick={() => setItems((l) => l && l.map((x, j) => (j === i ? { ...x, keep: !x.keep } : x)))}>
                    {it.keep ? 'Remove' : 'Undo'}
                  </button>
                </div>
                {it.compounds.length ? <div style={{ marginTop: 10 }}><CompoundChips ids={it.compounds} /></div> : null}
                {it.matches.length ? (
                  <label className="hint" style={{ display: 'block' }}>
                    Micros from USDA: {it.matches[it.choice]?.name ?? 'None'}
                    <select aria-label={'USDA match for ' + it.name} style={{ width: '100%', minHeight: 44 }}
                      value={it.choice} onChange={e => {
                        const choice = Number(e.target.value)
                        setItems(items.map((item, j) => j === i ? { ...item, choice } : item))
                      }}>
                      {it.matches.map((food, index) => <option key={food.id} value={index}>{food.name}</option>)}
                      <option value={-1}>Photo estimate only</option>
                    </select>
                  </label>
                ) : <div className="hint">No USDA match available. Using photo estimate.</div>}
                {it.note ? <div className="hint">{it.note}</div> : null}
              </div>
            )
          })}
          <div className="field">
            <label>Meal</label>
            <div className="seg" style={{ marginBottom: 0 }}>
              {MEALS.map((m) => <button key={m} className={m === meal ? 'on' : ''} onClick={() => setMeal(m)}>{MEAL_LABEL[m]}</button>)}
            </div>
          </div>
          <button className="btn" onClick={addAll}>Add {fmt(total)} kcal to {MEAL_LABEL[meal]}</button>
          <div className="hint" style={{ textAlign: 'center' }}>Photo estimates are rough. Adjust grams if you know better.</div>
        </>
      ) : null}
    </>
  )
}

/* ---------------- Recent ---------------- */

function RecentTab({ onPick }: { onPick: (f: FoodItem) => void }) {
  const [sort, setSort] = useState<'recent' | 'frequent'>('recent')
  const foods = useLiveQuery(
    () => (sort === 'recent' ? db.foods.orderBy('lastUsed').reverse() : db.foods.orderBy('uses').reverse()).limit(50).toArray(),
    [sort],
  )
  return (
    <>
      <div className="chips" style={{ marginBottom: 14 }}>
        <button className={`chip ${sort === 'recent' ? 'sel' : ''}`} onClick={() => setSort('recent')}>Recent</button>
        <button className={`chip ${sort === 'frequent' ? 'sel' : ''}`} onClick={() => setSort('frequent')}>Most used</button>
      </div>
      {foods?.length === 0 ? <div className="empty">Foods you log show up here for one-tap re-logging.</div> : null}
      {foods?.map((f) => (
        <button className="result" key={f.id} onClick={() => onPick(f)}>
          <div className="info">
            <div className="t">{f.name}</div>
            <div className="s">{f.brand ? `${f.brand} · ` : ''}used {f.uses}×</div>
          </div>
          <div className="k num">{fmt(f.per100.kcal)}<small>kcal/100g</small></div>
        </button>
      ))}
    </>
  )
}

/* ---------------- Quick add ---------------- */

function QuickTab({ date, meal, onDone }: { date: string; meal: Meal; onDone: () => void }) {
  const { toast } = useApp()
  const [name, setName] = useState('')
  const [v, setV] = useState({ kcal: '', protein: '', carbs: '', fat: '' })
  const num = (s: string) => (s.trim() === '' ? undefined : Number(s))
  const per100 = { kcal: num(v.kcal), protein: num(v.protein), carbs: num(v.carbs), fat: num(v.fat) }
  const valid = (per100.kcal ?? 0) > 0 || (per100.protein ?? 0) > 0

  async function save() {
    const food: FoodItem = {
      id: `custom:${crypto.randomUUID()}`,
      source: 'custom',
      name: name.trim() || 'Quick add',
      per100: Object.fromEntries(Object.entries(per100).filter(([, x]) => x !== undefined)),
      servings: [{ label: 'entry', grams: 100 }],
      compounds: [],
    }
    await logFood(food, 100, meal, date, 'Quick add')
    toast('Logged')
    onDone()
  }

  return (
    <>
      <div className="field"><label>Name</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Grandma's lasagna" /></div>
      <div className="row2">
        {(['kcal', 'protein', 'carbs', 'fat'] as const).map((k) => (
          <div className="field" key={k}>
            <label>{k === 'kcal' ? 'Calories' : `${k[0].toUpperCase()}${k.slice(1)} (g)`}</label>
            <input inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} />
          </div>
        ))}
      </div>
      <MacroStats n={scale(per100 as never, 100)} />
      <button className="btn" disabled={!valid} onClick={save}>Log it</button>
    </>
  )
}
