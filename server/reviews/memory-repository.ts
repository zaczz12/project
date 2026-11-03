// In memory ReviewRepository for tests. Reads the flags and observations of a
// MemoryObservationRepository, so tests can create flags through the observation service.
import type { MemoryObservationRepository } from '../observations/memory-repository.js'
import type { ReviewItem, ReviewRepository } from './repository.js'

export class MemoryReviewRepository implements ReviewRepository {
  private readonly observations: MemoryObservationRepository

  constructor(observations: MemoryObservationRepository) {
    this.observations = observations
  }

  async listOpen() {
    return this.observations.reviewFlags
      .filter((f) => f.resolvedAt === null)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
      .map((f): ReviewItem => {
        const { id, categoryId, observedAt, siteId, locationName, createdBy, version, deletedAt } =
          this.observations.observations.get(f.observationId)!
        return {
          ...structuredClone(f),
          observation: { id, categoryId, observedAt, siteId, locationName, createdBy, version, deletedAt },
        }
      })
  }

  async findById(id: string) {
    const flag = this.observations.reviewFlags.find((f) => f.id === id)
    return flag && structuredClone(flag)
  }

  async resolve(id: string, userId: string, at: Date) {
    const flag = this.observations.reviewFlags.find((f) => f.id === id)
    if (!flag) throw new Error(`No review flag ${id}`)
    if (!flag.resolvedAt) {
      flag.resolvedAt = at
      flag.resolvedBy = userId
    }
    return structuredClone(flag)
  }
}
