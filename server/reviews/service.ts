// Supervisor review of sync conflicts and possible duplicates (W18DAPPLE-24).
import { notFound } from '../errors.js'
import type { CurrentUser } from '../observations/service.js'
import type { ReviewRepository } from './repository.js'

export class ReviewService {
  private readonly repo: ReviewRepository

  constructor(repo: ReviewRepository) {
    this.repo = repo
  }

  listOpen() {
    return this.repo.listOpen()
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
