// Database access for observations. The service talks to the ObservationRepository
// interface so it can be tested without a database.
import { and, desc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { categoryVersions, observationStaff, observations, sites, users } from '../db/schema.js'

export type ObservationRow = typeof observations.$inferSelect

// An observation with the IDs of the staff present
export type Observation = ObservationRow & { staffIds: string[] }

export type NewObservation = Omit<
  typeof observations.$inferInsert,
  'version' | 'serverUpdatedAt' | 'deletedAt'
> & { staffIds: string[] }

export type ObservationChanges = Partial<
  Pick<
    NewObservation,
    'status' | 'categoryId' | 'categoryVersionId' | 'observedAt' | 'siteId' | 'locationName' | 'latitude' | 'longitude' |  'notes' | 'data' | 'staffIds'
  >
> & { updatedBy: string; updatedAt: Date }

export type ObservationStatus = ObservationRow['status']

export interface ObservationRepository {
  findById(id: string): Promise<Observation | undefined>
  // Observations the user created that have not been deleted, most recently edited first
  listByCreator(userId: string, status?: ObservationStatus): Promise<Observation[]>
  // Every user's observations that have not been deleted, for supervisors and administrators
  listAll(status?: ObservationStatus): Promise<Observation[]>
  insert(observation: NewObservation): Promise<Observation>
  // Applies the changes and increases the version. Staff are replaced if staffIds is given.
  update(id: string, changes: ObservationChanges): Promise<Observation>
  // Marks the observation as deleted. The row is kept so the deletion can sync to other devices.
  softDelete(id: string, userId: string, at: Date): Promise<void>

  // Checks for the records an observation refers to
  categoryVersionExists(categoryId: string, categoryVersionId: string): Promise<boolean>
  activeSiteExists(siteId: string): Promise<boolean>
  findActiveUserIds(userIds: string[]): Promise<string[]>
}

export class DrizzleObservationRepository implements ObservationRepository {
  async findById(id: string) {
    const db = getDb()
    const [row] = await db.select().from(observations).where(eq(observations.id, id))
    if (!row) return undefined

    const staff = await db
      .select({ userId: observationStaff.userId })
      .from(observationStaff)
      .where(eq(observationStaff.observationId, id))
    return { ...row, staffIds: staff.map((s) => s.userId) }
  }

  listByCreator(userId: string, status?: ObservationStatus) {
    return this.listWhere(userId, status)
  }

  listAll(status?: ObservationStatus) {
    return this.listWhere(undefined, status)
  }

  private async listWhere(creatorId: string | undefined, status?: ObservationStatus) {
    const db = getDb()
    const rows = await db
      .select()
      .from(observations)
      .where(
        and(
          creatorId ? eq(observations.createdBy, creatorId) : undefined,
          isNull(observations.deletedAt),
          status ? eq(observations.status, status) : undefined,
        ),
      )
      .orderBy(desc(observations.updatedAt))
    if (rows.length === 0) return []

    const staff = await db
      .select()
      .from(observationStaff)
      .where(
        inArray(
          observationStaff.observationId,
          rows.map((r) => r.id),
        ),
      )
    return rows.map((row) => ({
      ...row,
      staffIds: staff.filter((s) => s.observationId === row.id).map((s) => s.userId),
    }))
  }

  async insert({ staffIds, ...values }: NewObservation) {
    return getDb().transaction(async (tx) => {
      const [row] = await tx.insert(observations).values(values).returning()
      if (staffIds.length > 0) {
        await tx
          .insert(observationStaff)
          .values(staffIds.map((userId) => ({ observationId: row.id, userId })))
      }
      return { ...row, staffIds }
    })
  }

  async update(id: string, { staffIds, ...changes }: ObservationChanges) {
    return getDb().transaction(async (tx) => {
      const [row] = await tx
        .update(observations)
        .set({ ...changes, version: sql`${observations.version} + 1` })
        .where(eq(observations.id, id))
        .returning()

      if (staffIds) {
        await tx.delete(observationStaff).where(eq(observationStaff.observationId, id))
        if (staffIds.length > 0) {
          await tx.insert(observationStaff).values(staffIds.map((userId) => ({ observationId: id, userId })))
        }
        return { ...row, staffIds }
      }

      const staff = await tx
        .select({ userId: observationStaff.userId })
        .from(observationStaff)
        .where(eq(observationStaff.observationId, id))
      return { ...row, staffIds: staff.map((s) => s.userId) }
    })
  }

  async softDelete(id: string, userId: string, at: Date) {
    await getDb()
      .update(observations)
      .set({ deletedAt: at, updatedAt: at, updatedBy: userId, version: sql`${observations.version} + 1` })
      .where(eq(observations.id, id))
  }

  async categoryVersionExists(categoryId: string, categoryVersionId: string) {
    const [row] = await getDb()
      .select({ id: categoryVersions.id })
      .from(categoryVersions)
      .where(and(eq(categoryVersions.id, categoryVersionId), eq(categoryVersions.categoryId, categoryId)))
    return row !== undefined
  }

  async activeSiteExists(siteId: string) {
    const [row] = await getDb()
      .select({ id: sites.id })
      .from(sites)
      .where(and(eq(sites.id, siteId), eq(sites.isActive, true)))
    return row !== undefined
  }

  async findActiveUserIds(userIds: string[]) {
    if (userIds.length === 0) return []
    const rows = await getDb()
      .select({ id: users.id })
      .from(users)
      .where(and(inArray(users.id, userIds), eq(users.isActive, true)))
    return rows.map((r) => r.id)
  }
}
