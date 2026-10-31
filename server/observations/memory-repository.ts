// In memory ObservationRepository for tests.
import type {
  NewObservation,
  ObservationChanges,
  Observation,
  ObservationRepository,
  ObservationStatus,
} from './repository.js'

export class MemoryObservationRepository implements ObservationRepository {
  observations = new Map<string, Observation>()
  // Category ID to its version IDs
  categoryVersions = new Map<string, string[]>()
  siteIds = new Set<string>()
  userIds = new Set<string>()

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
    return observation
  }

  async update(id: string, { staffIds, ...changes }: ObservationChanges) {
    const existing = this.observations.get(id)
    if (!existing) throw new Error(`No observation ${id}`)

    const updated: Observation = {
      ...existing,
      ...changes,
      staffIds: staffIds ?? existing.staffIds,
      version: existing.version + 1,
      serverUpdatedAt: new Date(),
    }
    this.observations.set(id, structuredClone(updated))
    return updated
  }

  async softDelete(id: string, userId: string, at: Date) {
    const existing = this.observations.get(id)
    if (!existing) throw new Error(`No observation ${id}`)

    this.observations.set(id, {
      ...existing,
      deletedAt: at,
      updatedAt: at,
      updatedBy: userId,
      version: existing.version + 1,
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
