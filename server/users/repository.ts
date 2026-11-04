// Database access for managing staff accounts (W18DAPPLE-3).
import { asc, eq, sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { sessions, users } from '../db/schema.js'

export type UserRow = typeof users.$inferSelect
export type UserRole = UserRow['role']

export type NewUser = Pick<
  typeof users.$inferInsert,
  'username' | 'displayName' | 'email' | 'role' | 'passwordHash' | 'mustChangePassword'
>

export type UserChanges = Partial<
  Pick<UserRow, 'displayName' | 'email' | 'role' | 'isActive' | 'passwordHash' | 'mustChangePassword'>
>

export interface UserRepository {
  list(): Promise<UserRow[]>
  findById(id: string): Promise<UserRow | undefined>
  findByUsername(username: string): Promise<UserRow | undefined>
  insert(user: NewUser): Promise<UserRow>
  update(id: string, changes: UserChanges): Promise<UserRow>
  // Logs the user out on every device
  deleteSessions(userId: string): Promise<void>
}

export class DrizzleUserRepository implements UserRepository {
  async list() {
    return getDb().select().from(users).orderBy(asc(sql`lower(${users.displayName})`))
  }

  async findById(id: string) {
    const [user] = await getDb().select().from(users).where(eq(users.id, id)).limit(1)
    return user
  }

  async findByUsername(username: string) {
    const [user] = await getDb()
      .select()
      .from(users)
      .where(sql`lower(${users.username}) = lower(${username})`)
      .limit(1)
    return user
  }

  async insert(values: NewUser) {
    const [user] = await getDb().insert(users).values(values).returning()
    return user
  }

  async update(id: string, changes: UserChanges) {
    const [user] = await getDb().update(users).set(changes).where(eq(users.id, id)).returning()
    return user
  }

  async deleteSessions(userId: string) {
    await getDb().delete(sessions).where(eq(sessions.userId, userId))
  }
}
