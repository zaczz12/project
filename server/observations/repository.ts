// Database access for observations. The service talks to the ObservationRepository
// interface so it can be tested without a database.
import { and, asc, desc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import {
  categories,
  categoryVersions,
  observationHistory,
  observationStaff,
  observations,
  reviewFlags,
  sites,
  users,
} from '../db/schema.js'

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
    'status' | 'categoryId' | 'categoryVersionId' | 'observedAt' | 'siteId' | 'locationName' | 'latitude' | 'longitude' | 'locationAccuracyM' | 'locationSource' | 'notes' | 'data' | 'staffIds'
  >
> & { updatedBy: string; updatedAt: Date }

export type ObservationStatus = ObservationRow['status']

export type HistoryEntry = typeof observationHistory.$inferSelect
export type NewHistoryEntry = Omit<typeof observationHistory.$inferInsert, 'id' | 'recordedAt'>
// A history entry with the name of the person who made the change
export type HistoryListEntry = HistoryEntry & { changedByName: string }

// Walgett is on Sydney time. Used to decide which day an observation was made on.
export const OBSERVATION_TIME_ZONE = 'Australia/Sydney'

export type ReviewFlag = typeof reviewFlags.$inferSelect
export type NewReviewFlag = Pick<typeof reviewFlags.$inferInsert, 'observationId' | 'reason' | 'historyId' | 'duplicateOfId'>

// The copy of an observation kept in its history. Dates become ISO strings.
export function toSnapshot(observation: Observation): Record<string, unknown> {
  return JSON.parse(JSON.stringify(observation)) as Record<string, unknown>
}

export interface ObservationRepository {
  findById(id: string): Promise<Observation | undefined>
  // Observations the user created that have not been deleted, most recently edited first
  listByCreator(userId: string, status?: ObservationStatus): Promise<Observation[]>
  // Every user's observations that have not been deleted, for supervisors and administrators
  listAll(status?: ObservationStatus): Promise<Observation[]>
  insert(observation: NewObservation): Promise<Observation>
  // Applies the changes and increases the version. Staff are replaced if staffIds is given.
  // With expectedVersion, nothing is changed and undefined is returned if the observation
  // is no longer at that version (someone else saved it in the meantime).
  update(id: string, changes: ObservationChanges, expectedVersion?: number): Promise<Observation | undefined>
  // Marks the observation as deleted. The row is kept so the deletion can sync to other devices.
  softDelete(id: string, userId: string, at: Date): Promise<void>
  // insert, update and softDelete add a history entry themselves, in the same transaction.
  // This is for entries that are not a write to the observation (e.g. a conflict copy).
  addHistory(entry: NewHistoryEntry): Promise<HistoryEntry>
  // Oldest first
  listHistory(observationId: string): Promise<HistoryListEntry[]>
  addReviewFlag(flag: NewReviewFlag): Promise<ReviewFlag>
  // Other complete observations with the same category, location, day and creator
  findPossibleDuplicates(observation: Observation): Promise<string[]>
  // Whether the two have been flagged as possible duplicates before, either way round, resolved or not
  duplicateFlagExists(observationId: string, otherId: string): Promise<boolean>
  // Names used to describe an observation in messages
  findNames(observation: Pick<Observation, 'categoryId' | 'siteId'>): Promise<{ category?: string; site?: string }>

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
      const observation = { ...row, staffIds }
      await tx.insert(observationHistory).values(historyEntry(observation, 'created'))
      return observation
    })
  }

  async update(id: string, { staffIds, ...changes }: ObservationChanges, expectedVersion?: number) {
    return getDb().transaction(async (tx) => {
      const [row] = await tx
        .update(observations)
        .set({ ...changes, version: sql`${observations.version} + 1` })
        .where(
          and(
            eq(observations.id, id),
            expectedVersion === undefined ? undefined : eq(observations.version, expectedVersion),
          ),
        )
        .returning()
      if (!row) return undefined

      if (staffIds) {
        await tx.delete(observationStaff).where(eq(observationStaff.observationId, id))
        if (staffIds.length > 0) {
          await tx.insert(observationStaff).values(staffIds.map((userId) => ({ observationId: id, userId })))
        }
      }

      const observation = { ...row, staffIds: staffIds ?? (await staffPresent(tx, id)) }
      await tx.insert(observationHistory).values(historyEntry(observation, 'updated'))
      return observation
    })
  }

  async softDelete(id: string, userId: string, at: Date) {
    await getDb().transaction(async (tx) => {
      const [row] = await tx
        .update(observations)
        .set({ deletedAt: at, updatedAt: at, updatedBy: userId, version: sql`${observations.version} + 1` })
        .where(eq(observations.id, id))
        .returning()
      await tx
        .insert(observationHistory)
        .values(historyEntry({ ...row, staffIds: await staffPresent(tx, id) }, 'deleted'))
    })
  }

  async addHistory(entry: NewHistoryEntry) {
    const [row] = await getDb().insert(observationHistory).values(entry).returning()
    return row
  }

  async listHistory(observationId: string) {
    const rows = await getDb()
      .select({ entry: observationHistory, changedByName: users.displayName })
      .from(observationHistory)
      .innerJoin(users, eq(users.id, observationHistory.changedBy))
      .where(eq(observationHistory.observationId, observationId))
      .orderBy(asc(observationHistory.recordedAt), asc(observationHistory.version))
    return rows.map(({ entry, changedByName }) => ({ ...entry, changedByName }))
  }

  async addReviewFlag(flag: NewReviewFlag) {
    const [row] = await getDb().insert(reviewFlags).values(flag).returning()
    return row
  }

  async findPossibleDuplicates(observation: Observation) {
    const { id, status, categoryId, observedAt, siteId, locationName, createdBy } = observation
    if (status !== 'complete' || !categoryId || !observedAt) return []

    const day = sql`(${observedAt.toISOString()}::timestamptz at time zone ${OBSERVATION_TIME_ZONE})::date`
    const rows = await getDb()
      .select({ id: observations.id })
      .from(observations)
      .where(
        and(
          ne(observations.id, id),
          isNull(observations.deletedAt),
          eq(observations.status, 'complete'),
          eq(observations.categoryId, categoryId),
          eq(observations.createdBy, createdBy),
          siteId
            ? eq(observations.siteId, siteId)
            : and(
                isNull(observations.siteId),
                sql`lower(trim(${observations.locationName})) = lower(trim(${locationName ?? ''}))`,
              ),
          sql`(${observations.observedAt} at time zone ${OBSERVATION_TIME_ZONE})::date = ${day}`,
        ),
      )
    return rows.map((r) => r.id)
  }

  async duplicateFlagExists(observationId: string, otherId: string) {
    const [row] = await getDb()
      .select({ id: reviewFlags.id })
      .from(reviewFlags)
      .where(
        and(
          eq(reviewFlags.reason, 'possible_duplicate'),
          or(
            and(eq(reviewFlags.observationId, observationId), eq(reviewFlags.duplicateOfId, otherId)),
            and(eq(reviewFlags.observationId, otherId), eq(reviewFlags.duplicateOfId, observationId)),
          ),
        ),
      )
      .limit(1)
    return row !== undefined
  }

  async findNames({ categoryId, siteId }: Pick<Observation, 'categoryId' | 'siteId'>) {
    const db = getDb()
    const [category] = categoryId
      ? await db.select({ name: categories.name }).from(categories).where(eq(categories.id, categoryId))
      : []
    const [site] = siteId ? await db.select({ name: sites.name }).from(sites).where(eq(sites.id, siteId)) : []
    return { category: category?.name, site: site?.name }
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

type Transaction = Parameters<Parameters<ReturnType<typeof getDb>['transaction']>[0]>[0]

async function staffPresent(tx: Transaction, observationId: string) {
  const staff = await tx
    .select({ userId: observationStaff.userId })
    .from(observationStaff)
    .where(eq(observationStaff.observationId, observationId))
  return staff.map((s) => s.userId)
}

function historyEntry(observation: Observation, action: 'created' | 'updated' | 'deleted'): NewHistoryEntry {
  return {
    observationId: observation.id,
    version: observation.version,
    action,
    snapshot: toSnapshot(observation),
    changedBy: observation.updatedBy,
    changedAt: observation.updatedAt,
  }
}
