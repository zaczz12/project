export type UserRole = 'ranger' | 'supervisor' | 'administrator'

export type AuthUser = {
  id: string
  username: string
  displayName: string
  role: UserRole
  mustChangePassword: boolean
}

export type Session = {
  user: AuthUser
  expiresAt: string
}

export class AuthError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

export const OFFLINE_MESSAGE = "Can't connect right now. Check your internet connection and try again."

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`/api/auth${path}`, {
    ...init,
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', ...init.headers },
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    throw new AuthError(
      res.status,
      body.error ?? 'unknown_error',
      body.message ?? 'Something went wrong. Please try again.',
    )
  }
  return body as T
}

export function login(username: string, password: string) {
  return request<Session>('/login', { method: 'POST', body: JSON.stringify({ username, password }) })
}

export function logout() {
  return request<{ ok: true }>('/logout', { method: 'POST' })
}

export function getSession() {
  return request<Session>('/me')
}

export function changePassword(currentPassword: string, newPassword: string) {
  return request<{ user: AuthUser }>('/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  })
}
