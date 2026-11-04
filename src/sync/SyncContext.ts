import { createContext, useContext } from 'react'
import type { SyncResult } from '../helper/sync'

export type SyncContextValue = {
  online: boolean
  syncing: boolean
  pending: number
  failed: number
  lastResult: SyncResult | null
  sync: () => Promise<void>
  dismiss: () => void
}

export const SyncContext = createContext<SyncContextValue | null>(null)

export function useSync(): SyncContextValue {
  const value = useContext(SyncContext)
  if (!value) throw new Error('useSync must be used inside SyncProvider')
  return value
}
