// In memory ObservationRepository for tests.
import { randomUUID } from 'node:crypto'
import {
  OBSERVATION_TIME_ZONE,
  toSnapshot,
  type HistoryEntry,
  type NewHistoryEntry,
  type NewObservation,
  type NewReviewFlag,
  type ObservationChanges,
  type Observation,
  type ObservationRepository,
  type ObservationStatus,
  type ReviewFlag,
} from './repository.js'

export class MemoryObservationRepository implements ObservationRepository {
  observations = new Map<string, Observation>()
  // Category ID to its version IDs
  categoryVersions = new Map<string, string[]>()
  siteIds = new Set<string>()
  userIds = new Set<string>()
  history: HistoryEntry[] = []
  reviewFlags: ReviewFlag[] = []
  // Category, site or user ID to its name
  names = new Map<string, string>()

  async findById(id: string) {
    const observation = this.observations.get(id)
    return observation && structuredClone(observation)
  }

  async listByCreator(userId: string, status?: ObservationStatus) {
    return (await this.listAll(status)).filter((o) => o.createdBy === userId)
  }

  async listAll(status?: ObservationStatus) {
    return [...this.observations.values()]
      .filter((o) => o.deletedAt === null && (!status || o.status === status))
      .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
      .map((o) => structuredClone(o))
  }

  async insert(values: NewObservation) {
    const observation: Observation = {
      categoryId: null,
      categoryVersionId: null,
      status: 'draft',
      observedAt: null,
      siteId: null,
      locationName: null,
      latitude: null,
      longitude: null,
      locationSource: null,
      locationAccuracyM: null,
      locationNotes: null,
      notes: null,
      data: {},
      ...values,
      version: 1,
      serverUpdatedAt: new Date(),
      deletedAt: null,
    }
    this.observations.set(observation.id, structuredClone(observation))
    this.record(observation, 'created')
    return observation
  }

  async update(id: string, { staffIds, ...changes }: ObservationChanges, expectedVersion?: number) {
    const existing = this.observations.get(id)
    if (!existing) throw new Error(`No observation ${id}`)
    if (expectedVersion !== undefined && existing.version !== expectedVersion) return undefined

    const updated: Observation = {
      ...existing,
      ...changes,
      staffIds: staffIds ?? existing.staffIds,
      version: existing.version + 1,
      serverUpdatedAt: new Date(),
    }
    this.observations.set(id, structuredClone(updated))
    this.record(updated, 'updated')
    return updated
  }

  async softDelete(id: string, userId: string, at: Date) {
    const existing = this.observations.get(id)
    if (!existing) throw new Error(`No observation ${id}`)

    const deleted: Observation = {
      ...existing,
      deletedAt: at,
      updatedAt: at,
      updatedBy: userId,
      version: existing.version + 1,
    }
    this.observations.set(id, deleted)
    this.record(deleted, 'deleted')
  }

  async addHistory(entry: NewHistoryEntry) {
    const row: HistoryEntry = { ...entry, id: randomUUID(), recordedAt: new Date() }
    this.history.push(row)
    return structuredClone(row)
  }

  async listHistory(observationId: string) {
    return this.history
      .filter((h) => h.observationId === observationId)
      .map((h) => ({ ...structuredClone(h), changedByName: this.names.get(h.changedBy) ?? '' }))
  }

  async addReviewFlag(flag: NewReviewFlag) {
    const row: ReviewFlag = {
      historyId: null,
      duplicateOfId: null,
      ...flag,
      id: randomUUID(),
      createdAt: new Date(),
      resolvedAt: null,
      resolvedBy: null,
    }
    this.reviewFlags.push(row)
    return structuredClone(row)
  }

  async findPossibleDuplicates(observation: Observation) {
    const { id, status, categoryId, observedAt, createdBy } = observation
    if (status !== 'complete' || !categoryId || !observedAt) return []

    const place = (o: Observation) => o.siteId ?? `name:${o.locationName?.trim().toLowerCase()}`
    return [...this.observations.values()]
      .filter(
        (o) =>
          o.id !== id &&
          o.deletedAt === null &&
          o.status === 'complete' &&
          o.categoryId === categoryId &&
          o.createdBy === createdBy &&
          place(o) === place(observation) &&
          o.observedAt !== null &&
          sydneyDay(o.observedAt) === sydneyDay(observedAt),
      )
      .map((o) => o.id)
  }

  async duplicateFlagExists(observationId: string, otherId: string) {
    return this.reviewFlags.some(
      (f) =>
        f.reason === 'possible_duplicate' &&
        ((f.observationId === observationId && f.duplicateOfId === otherId) ||
          (f.observationId === otherId && f.duplicateOfId === observationId)),
    )
  }

  async findNames({ categoryId, siteId }: Pick<Observation, 'categoryId' | 'siteId'>) {
    return {
      category: categoryId ? this.names.get(categoryId) : undefined,
      site: siteId ? this.names.get(siteId) : undefined,
    }
  }

  private record(observation: Observation, action: 'created' | 'updated' | 'deleted') {
    void this.addHistory({
      observationId: observation.id,
      version: observation.version,
      action,
      snapshot: toSnapshot(observation),
      changedBy: observation.updatedBy,
      changedAt: observation.updatedAt,
    })
  }

  async categoryVersionExists(categoryId: string, categoryVersionId: string) {
    return this.categoryVersions.get(categoryId)?.includes(categoryVersionId) ?? false
  }

  async activeSiteExists(siteId: string) {
    return this.siteIds.has(siteId)
  }

  async findActiveUserIds(userIds: string[]) {
    return userIds.filter((id) => this.userIds.has(id))
  }
}

function sydneyDay(date: Date) {
  return date.toLocaleDateString('en-CA', { timeZone: OBSERVATION_TIME_ZONE })
}
