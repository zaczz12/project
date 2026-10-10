// Database access for observations. Routes talk to the ObservationRepository
// interface so they can be tested without a database.
import { and, desc, eq, inArray, isNull } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { observationStaff, observations } from '../db/schema.js'

export type ObservationRow = typeof observations.$inferSelect

// An observation with the IDs of the staff present
export type Observation = ObservationRow & { staffIds: string[] }

export type NewObservation = Omit<
  typeof observations.$inferInsert,
  'version' | 'serverUpdatedAt' | 'deletedAt'
> & { staffIds: string[] }

export type ObservationStatus = ObservationRow['status']

export interface ObservationRepository {
  findById(id: string): Promise<Observation | undefined>
  // Observations the user created that have not been deleted, most recently edited first
  listByCreator(userId: string, status?: ObservationStatus): Promise<Observation[]>
  insert(observation: NewObservation): Promise<Observation>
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

  async listByCreator(userId: string, status?: ObservationStatus) {
    const db = getDb()
    const rows = await db
      .select()
      .from(observations)
      .where(
        and(
          eq(observations.createdBy, userId),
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
}
