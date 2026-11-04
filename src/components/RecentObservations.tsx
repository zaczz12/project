import { useEffect, useState } from 'react'
import { ChevronRight, CloudAlert, CloudOff, FilePen, NotepadText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { getCategories, getObservations, getSites } from '../helper/observationsApi'
import { deviceStorageAvailable, offlineDb } from '../helper/offlineDb'
import { syncEvents } from '../helper/sync'
import type { Observation } from '../types/observation'

type Recent = Observation & { syncStatus?: string; deleted?: boolean }

const LIMIT = 3

// Observations from the server and from this device, most recently edited first.
// Either source may fail (e.g. offline), in which case it is left out.
async function loadRecent(userId?: string, everyone = false): Promise<Recent[]> {
  const [local, server] = await Promise.all([
    deviceStorageAvailable ? offlineDb.observations.toArray().catch(() => []) : [],
    getObservations().catch(() => null),
  ])
  const byId = new Map<string, Recent>()
  for (const obs of Array.isArray(server) ? server : []) byId.set(obs.id, obs)
  // Changes saved on this device win, since they have not been uploaded yet. Copies of
  // uploaded records are only used when the server can't be reached.
  for (const obs of Array.isArray(local) ? local : []) {
    if (userId && !everyone && obs.createdBy !== userId) continue
    if (obs.deleted) byId.delete(obs.id)
    else if (obs.syncStatus !== 'synced' || !server) byId.set(obs.id, obs)
  }
  return [...byId.values()]
    .sort((a, b) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
    .slice(0, LIMIT)
}

// ID to name lookup, or an empty one if the list cannot be loaded
async function loadNames<T extends { id: string; name: string }>(load: () => Promise<T[]>) {
  try {
    const items = await load()
    return new Map((Array.isArray(items) ? items : []).map((item) => [item.id, item.name]))
  } catch {
    return new Map<string, string>()
  }
}

function formatDate(value: string | null) {
  if (!value) return 'No date'
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? 'No date' : date.toLocaleDateString('en-AU', { dateStyle: 'medium' })
}

const badgeStyle = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold'

export default function RecentObservations({ userId, everyone = false }: { userId?: string; everyone?: boolean }) {
  const [items, setItems] = useState<Recent[] | null>(null)
  const [categoryNames, setCategoryNames] = useState(new Map<string, string>())
  const [siteNames, setSiteNames] = useState(new Map<string, string>())
  const [refresh, setRefresh] = useState(0)

  useEffect(() => {
    const reload = () => setRefresh((count) => count + 1)
    syncEvents.addEventListener('change', reload)
    return () => syncEvents.removeEventListener('change', reload)
  }, [])

  useEffect(() => {
    let active = true
    void Promise.all([loadRecent(userId, everyone), loadNames(getCategories), loadNames(getSites)]).then(
      ([recent, categories, sites]) => {
        if (!active) return
        setItems(recent)
        setCategoryNames(categories)
        setSiteNames(sites)
      },
    )
    return () => {
      active = false
    }
  }, [refresh, userId, everyone])

  if (items === null) {
    return (
      <div className="space-y-3" aria-busy="true" aria-label="Loading recent observations">
        {[0, 1].map((n) => (
          <div key={n} className="h-20 animate-pulse rounded-xl bg-[#e4e8e3]" />
        ))}
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl bg-[#f0f2ef] px-6 py-10 text-center text-[#52634f]">
        <NotepadText className="mx-auto mb-3" size={36} aria-hidden="true" />
        <p>No observations yet. Observations you save will appear here.</p>
      </div>
    )
  }

  return (
    <ul className="space-y-3">
      {items.map((obs) => {
        const activity = (obs.categoryId && categoryNames.get(obs.categoryId)) || 'No activity selected'
        const place = (obs.siteId && siteNames.get(obs.siteId)) || obs.locationName || 'No location'
        const draft = obs.status === 'draft'
        const pending = obs.syncStatus === 'pending'
        const failed = obs.syncStatus === 'failed'

        return (
          <li key={obs.id}>
            <Link
              to={`/observations/${obs.id}/edit`}
              className="flex items-center gap-4 rounded-xl bg-[#f0f2ef] px-4 py-4 text-[#304e34] transition hover:bg-[#e4e8e3] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#55735a]"
            >
              <span className="min-w-0 flex-1">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold">{activity}</span>
                  {draft && (
                    <span className={`${badgeStyle} border border-[#d9b75f] bg-[#f6e7c1] text-[#6b4e00]`}>
                      <FilePen size={14} aria-hidden="true" />Draft
                    </span>
                  )}
                  {pending && (
                    <span className={`${badgeStyle} border border-[#e8b49c] bg-[#fde2d6] text-[#8a3413]`}>
                      <CloudOff size={14} aria-hidden="true" />Not uploaded
                    </span>
                  )}
                  {failed && (
                    <span className={`${badgeStyle} border border-[#d8a99b] bg-[#fbeceb] text-[#a3261c]`}>
                      <CloudAlert size={14} aria-hidden="true" />Upload failed
                    </span>
                  )}
                </span>
                <span className="mt-1 block text-sm text-[#52634f]">
                  {formatDate(obs.observedAt)} · {place}
                </span>
              </span>
              <ChevronRight className="size-6 shrink-0" aria-hidden="true" />
            </Link>
          </li>
        )
      })}
    </ul>
  )
}
