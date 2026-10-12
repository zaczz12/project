// In-memory AuthRepository for tests and dev-fake.ts
import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import type { AuthRepository, SessionRecord, UserRecord } from './auth.repository.js'

export class FakeAuthRepository implements AuthRepository {
  users = new Map<string, UserRecord>()
  sessions = new Map<string, SessionRecord>()

  // Low bcrypt cost keeps tests fast
  addUser(fields: Partial<UserRecord> & { username: string; password: string }): UserRecord {
    const { password, ...rest } = fields
    const now = new Date()
    const user: UserRecord = {
      id: randomUUID(),
      email: null,
      displayName: fields.username,
      role: 'ranger',
      passwordHash: bcrypt.hashSync(password, 4),
      mustChangePassword: false,
      isActive: true,
      failedLoginAttempts: 0,
      lockedUntil: null,
      createdAt: now,
      updatedAt: now,
      ...rest,
    }
    this.users.set(user.id, user)
    return user
  }

  sessionsOf(userId: string): SessionRecord[] {
    return [...this.sessions.values()].filter((s) => s.userId === userId)
  }

  async findUserByUsername(username: string) {
    return [...this.users.values()].find(
      (u) => u.username.toLowerCase() === username.toLowerCase(),
    )
  }

  async findUserById(id: string) {
    return this.users.get(id)
  }

  async recordFailedLogin(userId: string, now: Date, maxAttempts: number, lockUntil: Date) {
    const user = this.users.get(userId)
    if (!user) return null
    if (user.lockedUntil && user.lockedUntil > now) return user.lockedUntil
    if (user.failedLoginAttempts + 1 >= maxAttempts) {
      user.failedLoginAttempts = 0
      user.lockedUntil = lockUntil
    } else {
      user.failedLoginAttempts += 1
      user.lockedUntil = null
    }
    return user.lockedUntil
  }

  async resetFailedLogins(userId: string) {
    const user = this.users.get(userId)
    if (user) {
      user.failedLoginAttempts = 0
      user.lockedUntil = null
    }
  }

  async createSession(session: { userId: string; tokenHash: string; expiresAt: Date }) {
    const id = randomUUID()
    this.sessions.set(id, { id, createdAt: new Date(), ...session })
  }

  async findSessionByTokenHash(tokenHash: string) {
    const session = [...this.sessions.values()].find((s) => s.tokenHash === tokenHash)
    const user = session && this.users.get(session.userId)
    return session && user ? { session, user } : undefined
  }

  async extendSession(sessionId: string, expiresAt: Date) {
    const session = this.sessions.get(sessionId)
    if (session) session.expiresAt = expiresAt
  }

  async deleteSession(sessionId: string) {
    this.sessions.delete(sessionId)
  }

  async deleteSessionByTokenHash(tokenHash: string) {
    for (const s of this.sessions.values()) {
      if (s.tokenHash === tokenHash) this.sessions.delete(s.id)
    }
  }

  async deleteExpiredSessions(userId: string, now: Date) {
    for (const s of this.sessionsOf(userId)) {
      if (s.expiresAt <= now) this.sessions.delete(s.id)
    }
  }

  async updatePassword(userId: string, passwordHash: string, keepSessionId: string) {
    const user = this.users.get(userId)
    if (!user) return
    Object.assign(user, {
      passwordHash,
      mustChangePassword: false,
      failedLoginAttempts: 0,
      lockedUntil: null,
    })
    for (const s of this.sessionsOf(userId)) {
      if (s.id !== keepSessionId) this.sessions.delete(s.id)
    }
  }
}
