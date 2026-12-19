import { createContext, useContext } from 'react'
import type { Profile, TargetSet } from './targets'

export interface AppCtx {
  profile: Profile
  targets: TargetSet
  toast: (text: string) => void
}

export const Ctx = createContext<AppCtx | null>(null)

export function useApp(): AppCtx {
  const c = useContext(Ctx)
  if (!c) throw new Error('App context missing')
  return c
}
