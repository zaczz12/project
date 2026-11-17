import { useEffect, useState } from 'react'
import { ArrowLeft, CircleCheck, ExternalLink } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import ReviewReasonBadge from '../components/ReviewReasonBadge'
import { errorMessage } from '../helper/api'
import { categoryVersion } from '../helper/categories'
import { getSites, getSpecies, getStaff } from '../helper/observationsApi'
import {
  formatReviewTime,
  getReview,
  resolveReview,
  type ReviewDetail,
  type ReviewFlag as ResolvedFlag,
  type ReviewedObservation,
} from '../helper/reviewsApi'
import type { ActivityCategory, FieldDefinition } from '../types/observation'

// Same styles as the Records page
const panelStyle = 'overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#d7d7d7]'
const panelHeadingStyle = 'flex flex-wrap items-center gap-2 bg-[#e5ebe1] px-4 py-3'
const buttonStyle =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a] disabled:cursor-not-allowed disabled:opacity-50'
const primaryButton = `${buttonStyle} bg-[#304e34] text-white hover:bg-[#243e28]`
const secondaryButton = `${buttonStyle} border border-[#91a390] bg-[#e0e5dc] text-[#36553a] hover:bg-[#d1dbcc]`

// The observation copy kept in history has the same fields as an observation
type Side = {
  title: string
  subtitle: string
  observation: Partial<ReviewedObservation>
  // Shown when the observation still exists and can be opened
  openId?: string
}

type Lookups = {
  sites: Map<string, string>
  staff: Map<string, string>
  species: Map<string, string>
  categories: Map<string, ActivityCategory>
}

async function loadMap<T>(load: () => Promise<T[]>, entry: (item: T) => [string, string]) {
  try {
    return new Map((await load()).map(entry))
  } catch {
    return new Map<string, string>()
  }
}

// The field definitions each side was recorded with, so values can be shown with their labels
async function loadCategories(versionIds: (string | null | undefined)[]) {
  const categories = new Map<string, ActivityCategory>()
  for (const id of new Set(versionIds.filter((v): v is string => !!v))) {
    try {
      categories.set(id, await categoryVersion(id))
    } catch {
      // Shown without labels
    }
  }
  return categories
}

function formatValue(field: FieldDefinition | undefined, value: unknown, lookups: Lookups): string {
  if (value === null || value === undefined || value === '') return 'Not recorded'
  if (Array.isArray(value)) {
    if (value.length === 0) return 'Not recorded'
    return value
      .map((item, index) =>
        item && typeof item === 'object' && field?.fields
          ? `${index + 1}. ${field.fields
              .map((sub) => `${sub.label}: ${formatValue(sub, (item as Record<string, unknown>)[sub.key], lookups)}`)
              .join(', ')}`
          : formatValue(undefined, item, lookups),
      )
      .join('\n')
  }
  if (typeof value === 'object') {
    if (field?.fields) {
      return field.fields
        .map((sub) => `${sub.label}: ${formatValue(sub, (value as Record<string, unknown>)[sub.key], lookups)}`)
        .join('\n')
    }
    return JSON.stringify(value)
  }
  switch (field?.type) {
    case 'boolean':
      return value ? 'Yes' : 'No'
    case 'select':
      return field.options?.find((o) => o.value === value)?.label ?? String(value)
    case 'species':
      return lookups.species.get(String(value)) ?? String(value)
    case 'photo':
      return 'Photo attached'
  }
  const text = String(value)
  return field?.unit ? `${text} ${field.unit}` : text
}

type Row = { label: string; values: [string, string] }

function compareRows(left: Partial<ReviewedObservation>, right: Partial<ReviewedObservation>, lookups: Lookups): Row[] {
  const describe = (obs: Partial<ReviewedObservation>) => {
    const category = obs.categoryVersionId ? lookups.categories.get(obs.categoryVersionId) : undefined
    return {
      Activity: category?.name ?? (obs.categoryId ? 'Unknown activity' : 'Not recorded'),
      Status: obs.status === 'complete' ? 'Complete' : 'Draft',
      'Date and time': formatReviewTime(obs.observedAt) ?? 'Not recorded',
      Site: (obs.siteId && (lookups.sites.get(obs.siteId) ?? (lookups.sites.size ? 'Archived site' : 'Unavailable offline'))) || 'Not recorded',
      'Typed location': obs.locationName || 'Not recorded',
      Coordinates: obs.latitude != null && obs.longitude != null ? `${obs.latitude}, ${obs.longitude}` : 'Not recorded',
      'Staff present': obs.staffIds?.length
        ? obs.staffIds.map((id) => lookups.staff.get(id) ?? (lookups.staff.size ? 'Former staff member' : 'Unavailable offline')).join(', ')
        : 'Not recorded',
      Notes: obs.notes || 'Not recorded',
    } as Record<string, string>
  }

  const a = describe(left)
  const b = describe(right)
  const rows: Row[] = Object.keys(a).map((label) => ({ label, values: [a[label], b[label]] }))

  // Activity specific fields, in the order of the form they were recorded with
  const fields = new Map<string, FieldDefinition>()
  for (const obs of [left, right]) {
    const category = obs.categoryVersionId ? lookups.categories.get(obs.categoryVersionId) : undefined
    for (const field of category?.fields ?? []) if (!fields.has(field.key)) fields.set(field.key, field)
  }
  for (const key of new Set([...Object.keys(left.data ?? {}), ...Object.keys(right.data ?? {})])) {
    if (!fields.has(key)) fields.set(key, { key, label: key, type: 'text' })
  }
  for (const field of fields.values()) {
    rows.push({
      label: field.label,
      values: [formatValue(field, left.data?.[field.key], lookups), formatValue(field, right.data?.[field.key], lookups)],
    })
  }
  return rows
}

function sides(review: ReviewDetail): [Side, Side] | null {
  const current = review.observation
  if (review.reason === 'sync_conflict') {
    if (!review.otherVersion) return null
    const other = review.otherVersion
    return [
      {
        title: 'Kept version',
        subtitle: `Current version ${current.version}, saved ${formatReviewTime(current.updatedAt) ?? ''}`,
        observation: current,
        openId: current.deletedAt ? undefined : current.id,
      },
      {
        title: 'Other version (not kept)',
        subtitle: `${other.changedByName || 'Unknown user'}, ${formatReviewTime(other.changedAt) ?? ''}. Kept in the history.`,
        observation: other.snapshot as Partial<ReviewedObservation>,
      },
    ]
  }
  if (!review.duplicateOf) return null
  const original = review.duplicateOf
  return [
    {
      title: 'Flagged observation',
      subtitle: `Saved ${formatReviewTime(current.createdAt) ?? ''}`,
      observation: current,
      openId: current.deletedAt ? undefined : current.id,
    },
    {
      title: 'Looks like',
      subtitle: `Saved ${formatReviewTime(original.createdAt) ?? ''}`,
      observation: original,
      openId: original.deletedAt ? undefined : original.id,
    },
  ]
}

function Comparison({ review, lookups }: { review: ReviewDetail; lookups: Lookups }) {
  const pair = sides(review)
  if (!pair) return <p role="alert" className="font-semibold text-[#a3261c]">The other version could not be found.</p>

  const rows = compareRows(pair[0].observation, pair[1].observation, lookups)
  const differences = rows.filter((row) => row.values[0] !== row.values[1]).length

  return (
    <section className={panelStyle} aria-labelledby="comparison-heading">
      <div className={panelHeadingStyle}>
        <h2 id="comparison-heading" className="font-semibold">Side by side</h2>
        <span className="text-sm text-[#52634f]">
          {differences === 0 ? 'No differences' : `${differences} ${differences === 1 ? 'difference' : 'differences'} highlighted`}
        </span>
      </div>
      <div className="overflow-x-auto bg-white">
        <table className="w-full min-w-[36rem] table-fixed border-collapse text-sm">
          <caption className="sr-only">Comparison of the two versions. Rows that differ are highlighted.</caption>
          <thead>
            <tr className="align-top">
              <th scope="col" className="w-36 p-3 text-left text-xs font-semibold text-[#333a32]"><span className="sr-only">Field</span></th>
              {pair.map((side) => (
                <th key={side.title} scope="col" className="p-3 text-left">
                  <span className="block text-base font-semibold text-[#304e34]">{side.title}</span>
                  <span className="block text-xs font-normal text-[#5f5f63]">{side.subtitle}</span>
                  {side.observation.deletedAt && <span className="mt-1 block text-xs font-semibold text-[#a3261c]">Deleted</span>}
                  {side.openId && (
                    <Link to={`/observations/${side.openId}/edit`} className="mt-2 inline-flex items-center gap-1 text-sm font-semibold text-[#36553a] underline">
                      Open observation<ExternalLink size={14} aria-hidden="true" />
                    </Link>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const differs = row.values[0] !== row.values[1]
              return (
                <tr key={row.label} className={`border-t border-[#e3e6e1] align-top ${differs ? 'bg-[#fff6db]' : ''}`}>
                  <th scope="row" className="p-3 text-left text-xs font-semibold text-[#333a32]">
                    {row.label}
                    {differs && <span className="sr-only"> (different)</span>}
                  </th>
                  {row.values.map((value, index) => (
                    <td key={index} className="whitespace-pre-wrap break-words p-3">{value}</td>
                  ))}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </section>
  )
}

export default function ReviewFlag() {
  const { id = '' } = useParams()
  const { user } = useAuth()
  const [review, setReview] = useState<ReviewDetail | null>(null)
  const [lookups, setLookups] = useState<Lookups | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [resolving, setResolving] = useState(false)
  const [resolved, setResolved] = useState<ResolvedFlag | null>(null)

  useEffect(() => {
    let active = true
    async function load() {
      try {
        const detail = await getReview(id)
        if (!active) return
        setReview(detail)
        if (detail.resolvedAt) setResolved(detail)

        const [sites, staff, species, categories] = await Promise.all([
          loadMap(getSites, (s) => [s.id, s.name]),
          loadMap(getStaff, (s) => [s.id, s.displayName]),
          loadMap(getSpecies, (s) => [s.id, s.commonName]),
          loadCategories([
            detail.observation.categoryVersionId,
            detail.duplicateOf?.categoryVersionId,
            detail.otherVersion?.snapshot.categoryVersionId as string | undefined,
          ]),
        ])
        if (active) setLookups({ sites, staff, species, categories })
      } catch (err) {
        if (active) setError(errorMessage(err))
      }
    }
    void load()
    return () => {
      active = false
    }
  }, [id])

  async function handleResolve() {
    setResolving(true)
    setError(null)
    try {
      setResolved(await resolveReview(id))
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setResolving(false)
    }
  }

  const resolvedByName = resolved?.resolvedBy === user?.id ? 'you' : (resolved?.resolvedBy && lookups?.staff.get(resolved.resolvedBy)) || 'another supervisor'

  return (
    <section className="mx-auto grid max-w-5xl gap-6 px-6 py-8 pb-24">
      <Link to="/reviews" className="inline-flex items-center gap-2 text-sm font-semibold text-[#36553a] underline">
        <ArrowLeft size={16} aria-hidden="true" />Back to flagged observations
      </Link>

      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-bold text-[#304e34]">Review flag</h1>
        {review && <ReviewReasonBadge reason={review.reason} />}
      </div>

      {error && <p role="alert" className="font-semibold text-[#a3261c]">{error}</p>}
      {!error && !review && <p>Loading…</p>}

      {review && (
        <>
          <p className="text-[#5f5f63]">
            {review.reason === 'sync_conflict'
              ? 'Two edits to this observation clashed during sync. The later edit was kept, and the other is saved in the history. If anything from the other version should be kept, open the observation and edit it.'
              : 'This observation has the same activity, location, day and observer as another one. Both have been kept. If one is a mistake, open it and delete it.'}{' '}
            Flagged {formatReviewTime(review.createdAt)}.
          </p>

          {lookups ? <Comparison review={review} lookups={lookups} /> : <p>Loading…</p>}

          {resolved ? (
            <div role="status" className="flex flex-wrap items-center gap-3 rounded-xl bg-[#e5ebe1] px-4 py-3 text-[#36553a]">
              <CircleCheck size={20} aria-hidden="true" />
              <span className="mr-auto font-semibold">
                Resolved by {resolvedByName} on {formatReviewTime(resolved.resolvedAt)}.
              </span>
              <Link to="/reviews" className={secondaryButton}>Back to the list</Link>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-3">
              <button type="button" disabled={resolving} onClick={() => void handleResolve()} className={primaryButton}>
                <CircleCheck size={16} aria-hidden="true" />{resolving ? 'Saving…' : 'Mark as resolved'}
              </button>
              <p className="text-sm text-[#5f5f63]">This records that you have looked at it. It does not change either observation.</p>
            </div>
          )}
        </>
      )}
    </section>
  )
}
