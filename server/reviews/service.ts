// Supervisor review of sync conflicts and possible duplicates (W18DAPPLE-24, W18DAPPLE-53).
import { notFound } from '../errors.js'
import type { HistoryListEntry, Observation, ObservationRepository, ReviewFlag } from '../observations/repository.js'
import type { CurrentUser } from '../observations/service.js'
import type { ReviewRepository } from './repository.js'

// Everything needed to compare the two sides of a flag
export type ReviewDetail = ReviewFlag & {
  // The observation as it is now. For a sync conflict, this is the version that was kept.
  observation: Observation
  // sync_conflict: the edit that was not kept, from the observation's history
  otherVersion: HistoryListEntry | null
  // possible_duplicate: the observation this one looks like
  duplicateOf: Observation | null
}

export class ReviewService {
  private readonly repo: ReviewRepository
  private readonly observations: ObservationRepository

  constructor(repo: ReviewRepository, observations: ObservationRepository) {
    this.repo = repo
    this.observations = observations
  }

  listOpen() {
    return this.repo.listOpen()
  }

  // One flag with both sides in full. Deleted observations are still shown, so a
  // supervisor can see what happened to them.
  async get(id: string): Promise<ReviewDetail> {
    const flag = await this.repo.findById(id)
    if (!flag) {
      throw notFound('This review item could not be found.')
    }

    const observation = await this.observations.findById(flag.observationId)
    if (!observation) {
      throw notFound('This review item could not be found.')
    }

    const otherVersion = flag.historyId
      ? ((await this.observations.listHistory(flag.observationId)).find((h) => h.id === flag.historyId) ?? null)
      : null
    const duplicateOf = flag.duplicateOfId ? ((await this.observations.findById(flag.duplicateOfId)) ?? null) : null

    return { ...flag, observation, otherVersion, duplicateOf }
  }

  // Marks the flag as looked at. Resolving it again keeps the first resolution.
  // The observations themselves are changed through the observation routes.
  async resolve(user: CurrentUser, id: string) {
    const flag = await this.repo.findById(id)
    if (!flag) {
      throw notFound('This review item could not be found.')
    }
    return this.repo.resolve(id, user.id, new Date())
  }
}
