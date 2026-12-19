import { useEffect, useState } from 'react'
import { exportAll, importAll, saveProfile } from '../lib/db'
import { apiStatus, type ApiStatus } from '../lib/api'
import { META, NUTRIENTS, fmt } from '../lib/nutrients'
import { useApp } from '../lib/store'
import { ProfileForm } from '../components/ProfileForm'
import { Sheet } from '../components/ui'
import { todayStr } from '../lib/util'

const CONF_LABEL = { standard: 'Standard', adjusted: 'Adjusted to you', experimental: 'Experimental', lab: 'Your number' } as const

export function Me() {
  const { profile, targets, toast } = useApp()
  const [editing, setEditing] = useState(false)
  const [status, setStatus] = useState<ApiStatus | null | undefined>(undefined)

  useEffect(() => { apiStatus().then(setStatus) }, [])

  async function backup() {
    const data = await exportAll()
    const blob = new Blob([JSON.stringify(data)], { type: 'application/json' })
    const file = new File([blob], `fitness-backup-${todayStr()}.json`, { type: 'application/json' })
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: 'Fitness app backup' }).catch(() => {})
    } else {
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = file.name
      a.click()
    }
  }

  async function restore(file: File) {
    try {
      await importAll(JSON.parse(await file.text()))
      toast('Backup restored')
      location.reload()
    } catch (e) {
      toast((e as Error).message)
    }
  }

  return (
    <>
      <div className="topbar"><h1>Me</h1></div>

      <div className="card">
        <h2>Profile <button className="btn small ghost" onClick={() => setEditing(true)}>Edit</button></h2>
        <div className="hint" style={{ marginTop: 0, fontSize: 14, color: 'var(--text)' }}>
          {profile.age} · {Math.floor(profile.heightCm / 2.54 / 12)}′{Math.round(profile.heightCm / 2.54) % 12}″ · {Math.round(profile.weightKg / 0.45359237)} lb · {profile.trainingDays} training days · goal: {profile.goal}
        </div>
        <div className="hint">Estimated burn {fmt(targets.tdee)} kcal/day · base metabolism {fmt(targets.bmr)} kcal</div>
      </div>

      <div className="card">
        <h2>Your targets <small>and why each is set</small></h2>
        {NUTRIENTS.map((n) => {
          const t = targets.targets[n.key]
          if (!t) return null
          return (
            <div className="tgt" key={n.key}>
              <div><b>{META[n.key].label}</b> <span className={`conf-${t.confidence}`} style={{ fontSize: 12 }}>· {CONF_LABEL[t.confidence]}</span></div>
              <div className="v num">
                {t.kind === 'limit' ? '≤ ' : t.kind === 'range' ? `${fmt(t.min)}–` : t.kind === 'track' ? 'track · ' : ''}{fmt(t.kind === 'range' ? t.max : t.goal)} {n.unit}
              </div>
              <div className="why">{t.why}</div>
            </div>
          )
        })}
      </div>

      <div className="card">
        <h2>Backup</h2>
        <div className="hint" style={{ marginTop: 0, marginBottom: 12 }}>Your log lives on this phone. Save a backup to Files or iCloud every week or two.</div>
        <div className="row2">
          <button className="btn ghost" onClick={backup}>Save backup</button>
          <label className="btn ghost">
            Restore
            <input type="file" accept="application/json,.json" hidden onChange={(e) => e.target.files?.[0] && restore(e.target.files[0])} />
          </label>
        </div>
      </div>

      <div className="card">
        <h2>Connections</h2>
        {status === undefined ? <div className="empty">Checking…</div> : status === null ? (
          <div className="empty">Server functions not reachable (normal when running locally).</div>
        ) : (
          <>
            <div className="tgt"><div>Photo AI</div><div className="v" style={{ color: status.gemini ? 'var(--lime)' : 'var(--red)' }}>{status.gemini ? (status.photo?.join(' → ') || 'Connected') : 'Key missing'}</div></div>
            <div className="tgt"><div>Food database (USDA)</div><div className="v" style={{ color: status.usda === 'own-key' ? 'var(--lime)' : 'var(--amber)' }}>{status.usda === 'own-key' ? 'Own key' : 'Demo key (low limit)'}</div></div>
            <div className="tgt"><div>Barcodes (Open Food Facts)</div><div className="v" style={{ color: 'var(--lime)' }}>No key needed</div></div>
          </>
        )}
      </div>

      {editing ? (
        <Sheet onClose={() => setEditing(false)}>
          <h2 style={{ marginTop: 0 }}>Edit profile</h2>
          <ProfileForm initial={profile} submitLabel="Save" onSave={async (p) => { await saveProfile(p); setEditing(false); toast('Targets updated') }} />
        </Sheet>
      ) : null}
    </>
  )
}
