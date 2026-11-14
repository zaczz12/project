import { Copy, GitCompareArrows } from 'lucide-react'
import { REASON_LABELS, type ReviewReason } from '../helper/reviewsApi'

export const badgeStyle = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold'

// Why an observation was flagged for review
export default function ReviewReasonBadge({ reason }: { reason: ReviewReason }) {
  return reason === 'sync_conflict' ? (
    <span className={`${badgeStyle} border border-[#e8b49c] bg-[#fde2d6] text-[#8a3413]`}>
      <GitCompareArrows size={14} aria-hidden="true" />{REASON_LABELS[reason]}
    </span>
  ) : (
    <span className={`${badgeStyle} border border-[#e2cf8f] bg-[#f3ecd2] text-[#6b5a1e]`}>
      <Copy size={14} aria-hidden="true" />{REASON_LABELS[reason]}
    </span>
  )
}
