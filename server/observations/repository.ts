// Database access for observations. Routes talk to the ObservationRepository
// interface so they can be tested without a database.
import { eq } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { observationStaff, observations } from '../db/schema.js'

export type ObservationRow = typeof observations.$inferSelect

// An observation with the IDs of the staff present
export type Observation = ObservationRow & { staffIds: string[] }

export type NewObservation = Omit<
  typeof observations.$inferInsert,
  'version' | 'serverUpdatedAt' | 'deletedAt'
> & { staffIds: string[] }

export interface ObservationRepository {
  findById(id: string): Promise<Observation | undefined>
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
