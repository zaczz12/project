import {
  findPasswordProblem,
  hashPassword,
  PASSWORD_PROBLEM_MESSAGES,
  verifyAgainstDummyHash,
  verifyPassword,
} from '../lib/password.js'
import { generateSessionToken, hashSessionToken } from '../lib/session-token.js'
import type { AuthRepository, UserRecord } from '../repositories/auth.repository.js'

export const SESSION_DAYS = 30
// Sliding expiry is extended at most once a day to avoid a write on every request
const SESSION_RENEW_INTERVAL_MS = 24 * 60 * 60 * 1000

const MINUTE_MS = 60 * 1000
const DAY_MS = 24 * 60 * MINUTE_MS

export type UserRole = UserRecord['role']

export type PublicUser = {
  id: string
  username: string
  displayName: string
  role: UserRole
  mustChangePassword: boolean
}

export type AuthContext = {
  user: PublicUser
  sessionId: string
  expiresAt: Date
}

export type LoginResult =
  | { ok: true; user: PublicUser; token: string; expiresAt: Date }
  | { ok: false; reason: 'invalid_credentials' }
  | { ok: false; reason: 'account_inactive' }

export type ChangePasswordResult =
  | { ok: true; user: PublicUser }
  | { ok: false; reason: 'wrong_current_password' }
  | { ok: false; reason: 'weak_password'; message: string }
  | { ok: false; reason: 'same_password' }

export type AuthService = ReturnType<typeof createAuthService>

export function toPublicUser(user: UserRecord): PublicUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    role: user.role,
    mustChangePassword: user.mustChangePassword,
  }
}

export function createAuthService(repo: AuthRepository, now: () => Date = () => new Date()) {
  return {
    async login(username: string, password: string): Promise<LoginResult> {
      const at = now()
      const user = await repo.findUserByUsername(username.trim())

      if (!user) {
        await verifyAgainstDummyHash(password)
        return { ok: false, reason: 'invalid_credentials' }
      }

      if (!(await verifyPassword(password, user.passwordHash))) {
        return { ok: false, reason: 'invalid_credentials' }
      }

      // Checked after the password so only the account owner learns it is inactive
      if (!user.isActive) return { ok: false, reason: 'account_inactive' }

      await repo.deleteExpiredSessions(user.id, at)

      const token = generateSessionToken()
      const expiresAt = new Date(at.getTime() + SESSION_DAYS * DAY_MS)
      await repo.createSession({ userId: user.id, tokenHash: hashSessionToken(token), expiresAt })

      return { ok: true, user: toPublicUser(user), token, expiresAt }
    },

    // `renewed` means the expiry moved and the cookie should be re-sent
    async authenticate(token: string): Promise<(AuthContext & { renewed: boolean }) | null> {
      const at = now()
      const found = await repo.findSessionByTokenHash(hashSessionToken(token))
      if (!found) return null

      const { session, user } = found
      if (session.expiresAt <= at) {
        await repo.deleteSession(session.id)
        return null
      }
      if (!user.isActive) return null

      let expiresAt = session.expiresAt
      let renewed = false
      const fullExpiry = new Date(at.getTime() + SESSION_DAYS * DAY_MS)
      if (fullExpiry.getTime() - expiresAt.getTime() >= SESSION_RENEW_INTERVAL_MS) {
        expiresAt = fullExpiry
        renewed = true
        await repo.extendSession(session.id, expiresAt)
      }

      return { user: toPublicUser(user), sessionId: session.id, expiresAt, renewed }
    },

    async logout(token: string): Promise<void> {
      await repo.deleteSessionByTokenHash(hashSessionToken(token))
    },

    async changePassword(
      auth: AuthContext,
      currentPassword: string,
      newPassword: string,
    ): Promise<ChangePasswordResult> {
      const user = await repo.findUserById(auth.user.id)
      if (!user) throw new Error(`User ${auth.user.id} not found`)

      if (!(await verifyPassword(currentPassword, user.passwordHash))) {
        return { ok: false, reason: 'wrong_current_password' }
      }

      const problem = findPasswordProblem(newPassword, user.username)
      if (problem) {
        return { ok: false, reason: 'weak_password', message: PASSWORD_PROBLEM_MESSAGES[problem] }
      }
      if (newPassword === currentPassword) return { ok: false, reason: 'same_password' }

      await repo.updatePassword(user.id, await hashPassword(newPassword), auth.sessionId)

      return { ok: true, user: { ...toPublicUser(user), mustChangePassword: false } }
    },
  }
}
