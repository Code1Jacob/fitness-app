import { useEffect, type ReactNode } from 'react'
import { COMPOUND_BY_ID } from '../lib/compounds'
import { fmt, type Nutrients } from '../lib/nutrients'
import type { Status } from '../lib/targets'

export const STATUS_COLOR: Record<Status, string> = {
  empty: '#2a3140',
  low: '#5b6478',
  close: '#ffb547',
  hit: '#c6ff3d',
  over: '#ff4d4d',
  info: '#a78bfa',
}

export function Ring({ value, goal, size = 148, stroke = 14 }: { value: number; goal: number; size?: number; stroke?: number }) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = goal > 0 ? Math.min(value / goal, 1) : 0
  const over = value > goal * 1.05
  const left = Math.round(goal - value)
  return (
    <div className="ring" style={{ width: size, height: size }}>
      <svg width={size} height={size}>
        <defs>
          <linearGradient id="ringgrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#3dd6ff" />
            <stop offset="100%" stopColor="#c6ff3d" />
          </linearGradient>
        </defs>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="#1f2531" strokeWidth={stroke} />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke={over ? '#ff4d4d' : 'url(#ringgrad)'} strokeWidth={stroke} strokeLinecap="round"
          strokeDasharray={`${c * pct} ${c}`} style={{ transition: 'stroke-dasharray .6s cubic-bezier(.2,.8,.2,1)' }}
        />
      </svg>
      <div className="center">
        <div className="big num">{Math.abs(left).toLocaleString()}</div>
        <div className="sub">{left >= 0 ? 'kcal left' : 'kcal over'}</div>
      </div>
    </div>
  )
}

export function Bar({ pct, color, height }: { pct: number; color: string; height?: number }) {
  return (
    <div className="track" style={height ? { height } : undefined}>
      <div className="fill" style={{ width: `${Math.max(0, Math.min(pct, 1)) * 100}%`, background: color }} />
    </div>
  )
}

export function Sheet({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = prev }
  }, [])
  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="sheet" role="dialog">
        <div className="grab" />
        <div className="sheet-inner">{children}</div>
      </div>
    </>
  )
}

export function Toast({ text, onDone }: { text: string; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, 1800)
    return () => clearTimeout(t)
  }, [onDone])
  return <div className="toast">{text}</div>
}

const chipClass = (id: string) => {
  const g = COMPOUND_BY_ID[id]?.group
  if (g === 'Sweetener') return 'chip sweet'
  if (g === 'Common trigger' || g === 'Stimulant') return 'chip trig'
  return 'chip add'
}

export function CompoundChips({ ids, counts }: { ids: string[]; counts?: Record<string, number> }) {
  if (!ids.length) return <div className="empty">Nothing notable detected.</div>
  return (
    <div className="chips">
      {ids.map((id) => (
        <span key={id} className={chipClass(id)}>
          {COMPOUND_BY_ID[id]?.label ?? id}
          {counts?.[id] && counts[id] > 1 ? <b>×{counts[id]}</b> : null}
        </span>
      ))}
    </div>
  )
}

export function MacroStats({ n }: { n: Nutrients }) {
  return (
    <div className="statrow">
      <div className="stat kcal"><b className="num">{fmt(n.kcal)}</b><span>kcal</span></div>
      <div className="stat p"><b className="num">{fmt(n.protein)}</b><span>protein g</span></div>
      <div className="stat c"><b className="num">{fmt(n.carbs)}</b><span>carbs g</span></div>
      <div className="stat f"><b className="num">{fmt(n.fat)}</b><span>fat g</span></div>
    </div>
  )
}

export function Icon({ name }: { name: 'today' | 'add' | 'detective' | 'me' | 'trend' }) {
  const common = { fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  switch (name) {
    case 'today':
      return <svg viewBox="0 0 24 24" {...common}><circle cx="12" cy="12" r="8.5" /><path d="M12 7.5V12l3 2" /></svg>
    case 'detective':
      return <svg viewBox="0 0 24 24" {...common}><circle cx="10.5" cy="10.5" r="6" /><path d="m15 15 5 5" /><path d="M8 10.5h5" /></svg>
    case 'trend':
      return <svg viewBox="0 0 24 24" {...common}><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></svg>
    case 'me':
      return <svg viewBox="0 0 24 24" {...common}><circle cx="12" cy="8.5" r="4" /><path d="M4.5 20c1.5-4 4.2-5.5 7.5-5.5s6 1.5 7.5 5.5" /></svg>
    default:
      return <svg viewBox="0 0 24 24" {...common}><path d="M12 5v14M5 12h14" /></svg>
  }
}
