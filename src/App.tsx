import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db, requestPersistence, saveProfile, type Meal } from './lib/db'
import { buildTargets, DEFAULT_PROFILE, type Profile } from './lib/targets'
import { Ctx } from './lib/store'
import { guessMeal, todayStr } from './lib/util'
import { Icon, Toast } from './components/ui'
import { ProfileForm } from './components/ProfileForm'
import { Today } from './screens/Today'
import { Detective } from './screens/Detective'
import { Progress } from './screens/Progress'
import { Me } from './screens/Me'

const AddFood = lazy(() => import('./screens/AddFood').then((m) => ({ default: m.AddFood })))

type Tab = 'today' | 'detective' | 'progress' | 'me'

export default function App() {
  // undefined while loading; { profile: undefined } once loaded with no profile yet
  const state = useLiveQuery(async () => ({ profile: (await db.settings.get('profile'))?.value as Profile | undefined }), [])
  const loaded = state !== undefined
  const profile = state?.profile

  const [tab, setTab] = useState<Tab>('today')
  const [date, setDate] = useState(todayStr())
  const [adding, setAdding] = useState<Meal | null>(null)
  const [toastText, setToastText] = useState<string | null>(null)
  const toast = useCallback((t: string) => setToastText(t), [])
  const clearToast = useCallback(() => setToastText(null), [])

  useEffect(() => { requestPersistence() }, [])

  // If the app was left open on "today" and the day changed, jump to the new today
  const lastToday = useRef(todayStr())
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      const now = todayStr()
      if (now !== lastToday.current) {
        setDate((d) => (d === lastToday.current ? now : d))
        lastToday.current = now
      }
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  const ctx = useMemo(() => (profile ? { profile, targets: buildTargets(profile), toast } : null), [profile, toast])

  if (!loaded) return null

  if (!profile || !ctx) {
    return (
      <div className="app welcome">
        <h1>Let’s set your targets.</h1>
        <p>Takes 30 seconds. Everything stays on your phone.</p>
        <ProfileForm initial={DEFAULT_PROFILE} submitLabel="Start tracking" onSave={(p) => saveProfile(p)} />
      </div>
    )
  }

  return (
    <Ctx.Provider value={ctx}>
      <div className="app">
        {tab === 'today' && <Today date={date} setDate={setDate} onAdd={(m) => setAdding(m ?? guessMeal())} onCheckin={() => setTab('detective')} />}
        {tab === 'detective' && <Detective date={todayStr()} />}
        {tab === 'progress' && <Progress />}
        {tab === 'me' && <Me />}
      </div>

      <nav className="tabbar">
        <div className="inner">
          <TabButton id="today" tab={tab} setTab={setTab} label="Today" icon="today" />
          <TabButton id="detective" tab={tab} setTab={setTab} label="Detective" icon="detective" />
          <button className="plus" aria-label="Add food" onClick={() => setAdding(guessMeal())}>+</button>
          <TabButton id="progress" tab={tab} setTab={setTab} label="Progress" icon="trend" />
          <TabButton id="me" tab={tab} setTab={setTab} label="Me" icon="me" />
        </div>
      </nav>

      {adding ? (
        <Suspense fallback={<div className="panel"><div className="loading"><span className="spinner" /></div></div>}>
          <AddFood date={date} meal={adding} onClose={() => { setAdding(null); setTab('today') }} />
        </Suspense>
      ) : null}
      {toastText ? <Toast text={toastText} onDone={clearToast} /> : null}
    </Ctx.Provider>
  )
}

function TabButton({ id, tab, setTab, label, icon }: { id: Tab; tab: Tab; setTab: (t: Tab) => void; label: string; icon: 'today' | 'detective' | 'trend' | 'me' }) {
  return (
    <button className={`tab ${tab === id ? 'on' : ''}`} onClick={() => setTab(id)}>
      <Icon name={icon} />
      {label}
    </button>
  )
}
