import { and, eq, lte, ne, sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { sessions, users } from '../db/schema.js'

export type UserRecord = typeof users.$inferSelect
export type SessionRecord = typeof sessions.$inferSelect

export interface AuthRepository {
  findUserByUsername(username: string): Promise<UserRecord | undefined>
  findUserById(id: string): Promise<UserRecord | undefined>


  createSession(session: { userId: string; tokenHash: string; expiresAt: Date }): Promise<void>
  findSessionByTokenHash(
    tokenHash: string,
  ): Promise<{ session: SessionRecord; user: UserRecord } | undefined>
  extendSession(sessionId: string, expiresAt: Date): Promise<void>
  deleteSession(sessionId: string): Promise<void>
  deleteSessionByTokenHash(tokenHash: string): Promise<void>
  deleteExpiredSessions(userId: string, now: Date): Promise<void>

  // Also clears mustChangePassword and deletes the user's other sessions
  updatePassword(userId: string, passwordHash: string, keepSessionId: string): Promise<void>
}

export const drizzleAuthRepository: AuthRepository = {
  async findUserByUsername(username) {
    const [user] = await getDb()
      .select()
      .from(users)
      .where(sql`lower(${users.username}) = lower(${username})`)
      .limit(1)
    return user
  },

  async findUserById(id) {
    const [user] = await getDb().select().from(users).where(eq(users.id, id)).limit(1)
    return user
  },

  async createSession(session) {
    await getDb().insert(sessions).values(session)
  },

  async findSessionByTokenHash(tokenHash) {
    const [row] = await getDb()
      .select({ session: sessions, user: users })
      .from(sessions)
      .innerJoin(users, eq(sessions.userId, users.id))
      .where(eq(sessions.tokenHash, tokenHash))
      .limit(1)
    return row
  },

  async extendSession(sessionId, expiresAt) {
    await getDb().update(sessions).set({ expiresAt }).where(eq(sessions.id, sessionId))
  },

  async deleteSession(sessionId) {
    await getDb().delete(sessions).where(eq(sessions.id, sessionId))
  },

  async deleteSessionByTokenHash(tokenHash) {
    await getDb().delete(sessions).where(eq(sessions.tokenHash, tokenHash))
  },

  async deleteExpiredSessions(userId, now) {
    await getDb()
      .delete(sessions)
      .where(and(eq(sessions.userId, userId), lte(sessions.expiresAt, now)))
  },

  async updatePassword(userId, passwordHash, keepSessionId) {
    await getDb().transaction(async (tx) => {
      await tx
        .update(users)
        .set({ passwordHash, mustChangePassword: false })
        .where(eq(users.id, userId))
      await tx
        .delete(sessions)
        .where(and(eq(sessions.userId, userId), ne(sessions.id, keepSessionId)))
    })
  },
}
