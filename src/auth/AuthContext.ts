import { createContext, useContext } from 'react'
import type { AuthUser, Session } from './api'

export type AuthContextValue = {
  session: Session | null
  user: AuthUser | null
  loading: boolean
  login: (username: string, password: string) => Promise<Session>
  logout: () => Promise<boolean>
  updateUser: (user: AuthUser) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const value = useContext(AuthContext)
  if (!value) throw new Error('useAuth must be used inside AuthProvider')
  return value
}
