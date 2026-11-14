import { apiRequest } from './api'
import type { HistoryEntry, Observation } from '../types/observation'

export type ReviewReason = 'sync_conflict' | 'possible_duplicate'

export const REASON_LABELS: Record<ReviewReason, string> = {
  sync_conflict: 'Sync conflict',
  possible_duplicate: 'Possible duplicate',
}

export function formatReviewTime(value: string | null | undefined) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? null : date.toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })
}

// A flag raised by sync (W18DAPPLE-24) for a supervisor to look at
export type ReviewFlag = {
  id: string
  observationId: string
  reason: ReviewReason
  // sync_conflict: the history entry for the edit that was not kept
  historyId: string | null
  // possible_duplicate: the observation this one looks like
  duplicateOfId: string | null
  createdAt: string
  resolvedAt: string | null
  resolvedBy: string | null
}

// Observations that have been deleted since they were flagged have deletedAt set
export type ReviewedObservation = Observation & { deletedAt: string | null }

// An open flag, as listed
export type ReviewItem = ReviewFlag & {
  observation: Pick<
    ReviewedObservation,
    'id' | 'categoryId' | 'observedAt' | 'siteId' | 'locationName' | 'createdBy' | 'version' | 'deletedAt'
  >
}

// One flag with both sides in full
export type ReviewDetail = ReviewFlag & {
  // The observation as it is now. For a sync conflict, the version that was kept.
  observation: ReviewedObservation
  otherVersion: HistoryEntry | null
  duplicateOf: ReviewedObservation | null
}

// Open flags, newest first. Supervisors and administrators only
export const getOpenReviews = () => apiRequest<ReviewItem[]>('/reviews')

export const getReview = (id: string) => apiRequest<ReviewDetail>(`/reviews/${encodeURIComponent(id)}`)

// Records who resolved the flag and when
export const resolveReview = (id: string) =>
  apiRequest<ReviewFlag>(`/reviews/${encodeURIComponent(id)}/resolve`, { method: 'POST' })
