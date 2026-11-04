import { apiRequest } from './api'
import type { UserRole } from '../auth/api'

// Staff accounts, as the admin user management routes return them
export type ManagedUser = {
  id: string
  username: string
  displayName: string
  email: string | null
  role: UserRole
  isActive: boolean
  mustChangePassword: boolean
  createdAt: string
}

export type NewUser = {
  username: string
  displayName: string
  email?: string
  role: UserRole
  password: string
  // The user must choose their own password when they first log in
  temporary: boolean
}

export const listUsers = () => apiRequest<ManagedUser[]>('/users')

export const createUser = (user: NewUser) =>
  apiRequest<ManagedUser>('/users', { method: 'POST', body: JSON.stringify(user) })

export const updateUser = (id: string, changes: Partial<Pick<ManagedUser, 'displayName' | 'role' | 'isActive'>>) =>
  apiRequest<ManagedUser>(`/users/${id}`, { method: 'PATCH', body: JSON.stringify(changes) })

export const setUserPassword = (id: string, password: string, temporary: boolean) =>
  apiRequest<ManagedUser>(`/users/${id}/password`, { method: 'PUT', body: JSON.stringify({ password, temporary }) })
