import { useEffect, useState } from 'react'
import { CalendarDays, ClipboardCheck, MapPin } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import ReviewReasonBadge, { badgeStyle } from '../components/ReviewReasonBadge'
import { errorMessage } from '../helper/api'
import { getCategories, getSites } from '../helper/observationsApi'
import { formatReviewTime, getOpenReviews, REASON_LABELS, type ReviewItem } from '../helper/reviewsApi'

// Same styles as the Records page
const panelStyle = 'overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#d7d7d7]'
const panelHeadingStyle = 'flex flex-wrap items-center gap-2 bg-[#e5ebe1] px-4 py-3'
const primaryButton =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#304e34] px-3 py-2 text-sm font-semibold text-white transition hover:bg-[#243e28] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a]'

// Open sync conflicts and possible duplicates (W18DAPPLE-53). Supervisors and administrators only.
export default function ReviewFlags() {
  const location = useLocation()
  const [items, setItems] = useState<ReviewItem[] | null>(null)
  const [categoryNames, setCategoryNames] = useState(new Map<string, string>())
  const [siteNames, setSiteNames] = useState(new Map<string, string>())
  const [error, setError] = useState<string | null>(null)
  const notice = (location.state as { notice?: string } | null)?.notice

  useEffect(() => {
    let active = true
    getOpenReviews()
      .then((list) => active && setItems(list))
      .catch((err: unknown) => active && setError(errorMessage(err)))
    // Names are only for display, so the list still shows if these cannot be loaded
    getCategories()
      .then((list) => active && setCategoryNames(new Map(list.map((c) => [c.id, c.name]))))
      .catch(() => {})
    getSites()
      .then((list) => active && setSiteNames(new Map(list.map((s) => [s.id, s.name]))))
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  return (
    <section className="mx-auto grid max-w-4xl gap-6 px-6 py-8 pb-24">
      <div className="flex items-center gap-3">
        <ClipboardCheck size={28} className="text-[#304e34]" aria-hidden="true" />
        <h1 className="text-3xl font-bold text-[#304e34]">Review flagged observations</h1>
      </div>
      <p className="text-[#5f5f63]">
        Observations flagged during sync because two edits clashed, or because they look like another observation.
        Fix anything that needs fixing by editing or deleting the observation, then mark the flag as resolved.
      </p>

      {notice && <p role="status" className="rounded-xl bg-[#e5ebe1] px-4 py-3 font-semibold text-[#36553a]">{notice}</p>}

      <section className={panelStyle} aria-labelledby="open-flags-heading">
        <div className={panelHeadingStyle}>
          <h2 id="open-flags-heading" className="font-semibold">Open flags{items && ` (${items.length})`}</h2>
        </div>
        <div className="p-4">
          {error && <p role="alert" className="font-semibold text-[#a3261c]">{error}</p>}
          {!error && !items && <p>Loading flags…</p>}
          {items?.length === 0 && <p>There is nothing to review.</p>}
          {items && items.length > 0 && (
            <ul className="grid gap-3">
              {items.map((item) => {
                const obs = item.observation
                const activity = (obs.categoryId && categoryNames.get(obs.categoryId)) || 'Observation'
                const place = (obs.siteId && siteNames.get(obs.siteId)) || obs.locationName || 'No location'
                return (
                  <li key={item.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#dfe4dc] bg-white p-4">
                    <div className="grid gap-1.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-lg font-semibold text-[#304e34]">{activity}</p>
                        <ReviewReasonBadge reason={item.reason} />
                        {obs.deletedAt && <span className={`${badgeStyle} bg-[#f6ded7] text-[#a3261c]`}>Deleted</span>}
                      </div>
                      <p className="flex items-center gap-2 text-sm text-[#333a32]">
                        <CalendarDays size={16} className="shrink-0 text-[#36553a]" aria-hidden="true" />
                        {formatReviewTime(obs.observedAt) ?? 'No date'}
                      </p>
                      <p className="flex items-center gap-2 text-sm text-[#333a32]">
                        <MapPin size={16} className="shrink-0 text-[#36553a]" aria-hidden="true" />{place}
                      </p>
                      <p className="text-xs text-[#5f5f63]">Flagged {formatReviewTime(item.createdAt)}</p>
                    </div>
                    <Link to={`/reviews/${item.id}`} className={primaryButton} aria-label={`Review ${REASON_LABELS[item.reason].toLowerCase()}: ${activity}, ${place}`}>
                      Review
                    </Link>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>
    </section>
  )
}
