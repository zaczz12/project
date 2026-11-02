// Database access for review flags. Flags are added by the observation service
// (see ObservationRepository.addReviewFlag); this is for supervisors working through them.
import { and, desc, eq, isNull } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { observations, reviewFlags } from '../db/schema.js'
import type { ReviewFlag } from '../observations/repository.js'

// A flag with enough of its observation to show it in a list
export type ReviewItem = ReviewFlag & {
  observation: Pick<
    typeof observations.$inferSelect,
    'id' | 'categoryId' | 'observedAt' | 'siteId' | 'locationName' | 'createdBy' | 'version' | 'deletedAt'
  >
}

export interface ReviewRepository {
  // Flags not resolved yet, newest first
  listOpen(): Promise<ReviewItem[]>
  findById(id: string): Promise<ReviewFlag | undefined>
  resolve(id: string, userId: string, at: Date): Promise<ReviewFlag>
}

export class DrizzleReviewRepository implements ReviewRepository {
  async listOpen() {
    const rows = await getDb()
      .select({
        flag: reviewFlags,
        observation: {
          id: observations.id,
          categoryId: observations.categoryId,
          observedAt: observations.observedAt,
          siteId: observations.siteId,
          locationName: observations.locationName,
          createdBy: observations.createdBy,
          version: observations.version,
          deletedAt: observations.deletedAt,
        },
      })
      .from(reviewFlags)
      .innerJoin(observations, eq(observations.id, reviewFlags.observationId))
      .where(isNull(reviewFlags.resolvedAt))
      .orderBy(desc(reviewFlags.createdAt))
    return rows.map(({ flag, observation }) => ({ ...flag, observation }))
  }

  async findById(id: string) {
    const [row] = await getDb().select().from(reviewFlags).where(eq(reviewFlags.id, id))
    return row
  }

  async resolve(id: string, userId: string, at: Date) {
    const [row] = await getDb()
      .update(reviewFlags)
      .set({ resolvedAt: at, resolvedBy: userId })
      .where(and(eq(reviewFlags.id, id), isNull(reviewFlags.resolvedAt)))
      .returning()
    return row ?? (await this.findById(id))!
  }
}
