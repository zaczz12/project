import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as api from './api'
import { AuthContext } from './AuthContext'

// The session is cached on the device so the app keeps working offline (W18DAPPLE-1 AC6/AC7)
const STORAGE_KEY = 'ranger-session'

function loadCachedSession(): api.Session | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as api.Session) : null
  } catch {
    return null
  }
}

function saveCachedSession(session: api.Session | null) {
  try {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Storage unavailable (e.g. private browsing)
  }
}

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<api.Session | null>(null)
  const [loading, setLoading] = useState(true)
  // Set once the user logs in or out, so a slower initial session check cannot overwrite it
  const changedByUser = useRef(false)

  const store = useCallback((next: api.Session | null) => {
    saveCachedSession(next)
    setSession(next)
  }, [])

  useEffect(() => {
    api
      .getSession()
      .then((current) => {
        if (!changedByUser.current) store(current)
      })
      .catch((err) => {
        if (changedByUser.current) return
        // 401 means the session is gone. Anything else (no signal) falls back to the cached user.
        if (err instanceof api.AuthError && err.status === 401) store(null)
        else setSession(loadCachedSession())
      })
      .finally(() => setLoading(false))
  }, [store])

  const login = useCallback(
    async (username: string, password: string) => {
      const next = await api.login(username, password)
      changedByUser.current = true
      store(next)
      return next
    },
    [store],
  )

  const logout = useCallback(async () => {
    try {
      await api.logout()
    } catch {
      // Still log out on the device when offline
    }
    changedByUser.current = true
    store(null)
  }, [store])

  const updateUser = useCallback(
    (user: api.AuthUser) => {
      setSession((current) => {
        const next = current ? { ...current, user } : null
        saveCachedSession(next)
        return next
      })
    },
    [],
  )

  const value = useMemo(
    () => ({ session, user: session?.user ?? null, loading, login, logout, updateUser }),
    [session, loading, login, logout, updateUser],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
