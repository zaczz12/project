// In memory UserRepository for tests.
import { randomUUID } from 'node:crypto'
import type { NewUser, UserChanges, UserRepository, UserRow } from './repository.js'

export class MemoryUserRepository implements UserRepository {
  users = new Map<string, UserRow>()
  // User IDs whose sessions were deleted
  loggedOut: string[] = []

  add(fields: Partial<UserRow> & Pick<UserRow, 'username'>): UserRow {
    const now = new Date()
    const user: UserRow = {
      id: randomUUID(),
      email: null,
      displayName: fields.username,
      role: 'ranger',
      passwordHash: 'hash',
      mustChangePassword: false,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
      ...fields,
    }
    this.users.set(user.id, user)
    return structuredClone(user)
  }

  async list() {
    return [...this.users.values()]
      .sort((a, b) => a.displayName.localeCompare(b.displayName))
      .map((u) => structuredClone(u))
  }

  async findById(id: string) {
    const user = this.users.get(id)
    return user && structuredClone(user)
  }

  async findByUsername(username: string) {
    const user = [...this.users.values()].find((u) => u.username.toLowerCase() === username.toLowerCase())
    return user && structuredClone(user)
  }

  async insert(values: NewUser) {
    return this.add({ ...values, email: values.email ?? null })
  }

  async update(id: string, changes: UserChanges) {
    const user = this.users.get(id)
    if (!user) throw new Error(`No user ${id}`)
    Object.assign(user, changes, { updatedAt: new Date() })
    return structuredClone(user)
  }

  async deleteSessions(userId: string) {
    this.loggedOut.push(userId)
  }
}
