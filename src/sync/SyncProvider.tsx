import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { liveQuery } from 'dexie'
import { useAuth } from '../auth/AuthContext'
import { deviceStorageAvailable, offlineDb } from '../helper/offlineDb'
import { syncNow, type SyncResult } from '../helper/sync'
import { SyncContext } from './SyncContext'

// Tries again every few minutes in case the device says it is online but the signal is weak
const RETRY_INTERVAL = 2 * 60_000

const hasNews = (result: SyncResult) =>
  result.synced > 0 || result.failed > 0 || result.conflicts.length > 0 || result.needsLogin

export default function SyncProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth()
  const userId = user?.id
  const role = user?.role
  const [online, setOnline] = useState(() => navigator.onLine)
  const [syncing, setSyncing] = useState(false)
  const [counts, setCounts] = useState({ pending: 0, failed: 0 })
  const [lastResult, setLastResult] = useState<SyncResult | null>(null)

  const sync = useCallback(async () => {
    if (!userId) return
    setSyncing(true)
    try {
      const result = await syncNow({ id: userId, role })
      if (hasNews(result)) setLastResult(result)
    } catch (err) {
      console.error('Sync failed', err)
    } finally {
      setSyncing(false)
    }
  }, [userId, role])

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  // Sync when the app opens, when the signal comes back and when the app is reopened
  useEffect(() => {
    if (!userId) return
    const start = setTimeout(() => void sync(), 0)
    const reopened = () => {
      if (document.visibilityState === 'visible' && navigator.onLine) void sync()
    }
    const retry = setInterval(() => {
      if (navigator.onLine) void sync()
    }, RETRY_INTERVAL)
    const reconnected = () => void sync()
    window.addEventListener('online', reconnected)
    document.addEventListener('visibilitychange', reopened)
    return () => {
      clearTimeout(start)
      clearInterval(retry)
      window.removeEventListener('online', reconnected)
      document.removeEventListener('visibilitychange', reopened)
    }
  }, [userId, sync])

  useEffect(() => {
    if (!userId || !deviceStorageAvailable) return
    const subscription = liveQuery(async () => {
      const mine = await offlineDb.observations.where('syncStatus').anyOf('pending', 'failed')
        .filter((obs) => obs.updatedBy === userId)
        .toArray()
      return {
        pending: mine.filter((obs) => obs.syncStatus === 'pending').length,
        failed: mine.filter((obs) => obs.syncStatus === 'failed').length,
      }
    }).subscribe({ next: setCounts, error: () => {} })
    return () => subscription.unsubscribe()
  }, [userId])

  const dismiss = useCallback(() => setLastResult(null), [])

  const value = useMemo(
    () => ({
      online,
      syncing,
      pending: userId ? counts.pending : 0,
      failed: userId ? counts.failed : 0,
      lastResult,
      sync,
      dismiss,
    }),
    [online, syncing, userId, counts, lastResult, sync, dismiss],
  )

  return <SyncContext.Provider value={value}>{children}</SyncContext.Provider>
}
