import ObservationPhotos from '../components/ObservationPhotos'
import { PhotoObservationContext } from '../helper/photoContext'
import { useState, useEffect, useMemo } from 'react'
import { CalendarDays, ChevronDown, ChevronUp, CircleCheck, CirclePlus, CloudAlert, CloudCheck, CloudOff, Download, FilePen, MapPin, NotepadText, Pencil, Trash2, TriangleAlert, Users } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { deleteObservation, getCategories, getObservations, getSites, getStaff, getSpecies } from '../helper/observationsApi'
import { errorMessage, isNetworkError } from '../helper/api'
import type { Observation } from '../types/observation'
import { useAuth } from '../auth/AuthContext'
import { offlineDb } from '../helper/offlineDb'
import { seesEveryone, storeServerCopies, syncEvents, syncNow } from '../helper/sync'
import { categoryVersion } from '../helper/categories'
import { downloadCsv, exportFilename, observationsToCsv } from '../helper/exportCsv'
import type { ActivityCategory, SpeciesOption } from '../types/observation'

type LocalObservation = Observation & { syncStatus?: string; baseVersion?: number; deleted?: boolean; lastError?: string }

// ID to name lookups for showing activity, site and staff names instead of IDs
type Names = {
  categories: Map<string, string>
  sites: Map<string, string>
  staff: Map<string, string>
  species: Map<string, string>
}

const emptyNames: Names = { categories: new Map(), sites: new Map(), staff: new Map(), species: new Map() }

// Loads one reference list, or an empty list if it fails (e.g. offline)
async function loadList<T extends { id: string }>(load: () => Promise<T[]>, label: (item: T) => string) {
  try {
    const items = await load()
    return new Map(items.map((item) => [item.id, label(item)]))
  } catch {
    return new Map<string, string>()
  }
}

function formatDateTime(value: string | null | undefined) {
  if (!value) return null
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? null
    : date.toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' })
}

const isPending = (obs: LocalObservation) => obs.syncStatus === 'pending'
const isFailed = (obs: LocalObservation) => obs.syncStatus === 'failed'
const newestFirst = (a: LocalObservation, b: LocalObservation) => (b.updatedAt ?? '').localeCompare(a.updatedAt ?? '')
const isDraft = (obs: LocalObservation) => obs.status === 'draft'

//For activity specific observations
function activitySpecificData(value: unknown, species: Map<string, string>):string {
  if (typeof value === 'string') {
    if (value.startsWith('data:image/')) return ''
    return `${value} ${species.get(value) ?? ''}`
  }

  if (Array.isArray(value)) {
    return value.map((item) => activitySpecificData(item, species)).join(' ')
  }

  if (value && typeof value === 'object') {
    return Object.values(value).map((item) => activitySpecificData(item, species)).join(' ')
  }
  return ''
}

function siteDetails(obs: LocalObservation): string {
  if (obs.siteId) {
    return `site:${obs.siteId}`
  }

  return obs.locationName?.trim() ? `custom:${obs.locationName.trim().toLowerCase()}` : ''
}

// Gets the date of the observation
function observationDay(obs: LocalObservation): string {
  if (!obs.observedAt) return ''
  const date = new Date(obs.observedAt)
  if (!Number.isFinite(date.getTime())) return ''
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function observationTimestamp(obs: LocalObservation): number {
  const timestamp = Date.parse(obs.observedAt ?? '')
  return Number.isFinite(timestamp) ? timestamp : 0
}

function categoryName(obs: LocalObservation, names: Names): string {
  return obs.categoryId ? names.categories.get(obs.categoryId) ?? obs.categoryId : 'No activity selected'
}

type SortBy = 'newest' | 'oldest' |'category-asc' | 'category-desc'

// Same styles as the observation form (ObservationForm.tsx and ObservationEnter.tsx)
const panelStyle = 'overflow-hidden rounded-xl border border-[#dfe4dc] bg-[#d7d7d7]'
const panelHeadingStyle = 'flex flex-wrap items-center gap-2 bg-[#e5ebe1] px-4 py-3'
const buttonStyle =
  'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#36553a] disabled:cursor-not-allowed disabled:opacity-50'
const primaryButton = `${buttonStyle} bg-[#304e34] text-white hover:bg-[#243e28]`
const secondaryButton = `${buttonStyle} border border-[#91a390] bg-[#e0e5dc] text-[#36553a] hover:bg-[#d1dbcc]`
const dangerButton = `${buttonStyle} border border-[#d8a99b] bg-white text-[#a3261c] hover:bg-[#fff2eb]`
const badgeStyle = 'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold'
const filterStyle = 'rounded-lg px-3 py-2 text-sm text-[#2d3b2f] border border-[#8aa381] w-full min-w-0 max-w-full min-h-8 bg-white'

export default function RecordList() {
  const { user, loading: authLoading } = useAuth()
  const location = useLocation()
  const [observations, setObservations] = useState<LocalObservation[]>([])
  const [names, setNames] = useState<Names>(emptyNames)
  const [isLoading, setIsLoading] = useState<boolean>(true)
  const [error, setError] = useState<string | null>(null)
// True when the server could not be reached, so only records saved on this device are listed
const [deviceOnly, setDeviceOnly] = useState(false)
  const [notice, setNotice] = useState<string | null>(
    (location.state as { notice?: string } | null)?.notice ?? null,
  )
  // Set when the notice is something to check, such as a sync conflict, rather than a success
  const [noticeIsWarning, setNoticeIsWarning] = useState(
    (location.state as { warning?: boolean } | null)?.warning ?? false,
  )
  const [openId, setOpenId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [retryingId, setRetryingId] = useState<string | null>(null)
  const [refresh, setRefresh] = useState(0)
  const [search, setSearch] = useState('')
  const [categorySelected, setCategorySelected] = useState('')
  const [siteSelected, setSiteSelected] = useState('')
  const [staffSelected, setStaffSelected] = useState('')
  const [syncSelected, setSyncSelected] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sortBy, setSortBy] = useState<SortBy>('newest')
  const [exporting, setExporting] = useState(false)

  useEffect(() => {
    const reload = () => setRefresh((count) => count + 1)
    syncEvents.addEventListener('change', reload)
    return () => syncEvents.removeEventListener('change', reload)
  }, [])

  useEffect(() => {
    // Check authorisation status
    if (authLoading) return

    // If no user is logged in, return
    if (!user) return

    // Get observations and set cancelled to false
    const viewer = user
    let cancelled = false
    async function fetchObservations() {
    if (!refresh) setIsLoading(true)
    setError(null)
    setDeviceOnly(false)

      try {
        // Load this user's observations from the device first, so they show offline too
        const localRecords = (await offlineDb.observations.toArray())
          .filter((obs) => seesEveryone(viewer) || obs.createdBy === viewer.id)

        // Do not get observations if the page is exited
        if (cancelled) return

        setObservations(localRecords.filter((obs) => !obs.deleted).sort(newestFirst))

        // Try to load database records
        try {
          const dbObservations = await getObservations()
          void storeServerCopies(viewer, dbObservations).catch((err) => console.error('Could not update the copy of records on this device', err))
          // Merge both sources by ID
          const merged = new Map(
            dbObservations.map((obs): [string, LocalObservation] => [obs.id, obs])
          )

          for (const local of localRecords) {
            if (local.syncStatus === 'synced') continue
            if (local.deleted) merged.delete(local.id)
            else merged.set(local.id, local)
          }
          if (!cancelled) setObservations(Array.from(merged.values()).sort(newestFirst))
        } catch {
          if (!cancelled) setDeviceOnly(true)
        }

        // Names for activities, sites, staff and species. Left empty if offline.
        const [categories, sites, staff, species] = await Promise.all([
          loadList(getCategories, (c) => c.name),
          loadList(getSites, (s) => s.name),
          loadList(getStaff, (s) => s.displayName),
          loadList(getSpecies, (s) => [s.commonName, s.scientificName].filter(Boolean).join(' ')),
        ])
        if (!cancelled) setNames({ categories, sites, staff, species })
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load records')
      } finally {
        setIsLoading(false)
      }
    }
    fetchObservations()

    return () => { cancelled = true }
  }, [user, authLoading, refresh])

  const categoryDropdown = useMemo(() => {
    return [...names.categories.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [names.categories])

  const siteDropdown = useMemo(() => {
    const options = new Map<string, string>()

    for (const obs of observations) {
      const key = siteDetails(obs)

      if (key && !options.has(key)) {
        options.set(key, (obs.siteId && names.sites.get(obs.siteId)) || obs.locationName?.trim() || obs.siteId || key)
      }
    }

    return [...options].sort((a, b) => a[1].localeCompare(b[1]))
  }, [observations, names])

  const staffDropdown = useMemo(() => {
    return [...names.staff.entries()].sort((a, b) => a[1].localeCompare(b[1]))
  }, [names.staff])

  const observationsDisplayed = useMemo(() => {
    const term = search.trim().toLowerCase()
    
    return observations.filter((obs) => {
      if (categorySelected && obs.categoryId !== categorySelected) {
        return false
      }

      if (siteSelected && siteDetails(obs) !== siteSelected) {
        return false
      }

      if (staffSelected && !(obs.staffIds ?? []).includes(staffSelected)) {
        return false
      }

      if (syncSelected && (obs.syncStatus ?? 'synced') !== syncSelected) {
        return false
      }

      const day = observationDay(obs)
      if ((startDate || endDate) && !day) return false
      if (startDate && day < startDate) return false
      if (endDate && day > endDate) return false

      if (!term) return true

      const searchableText = [obs.notes ?? '', obs.locationName ?? '', obs.siteId ? names.sites.get(obs.siteId) ?? obs.siteId : '', activitySpecificData(obs.data ?? {}, names.species),].join(' ').toLowerCase()

      return searchableText.includes(term)
    }).sort((a, b) => {
      if (sortBy === 'category-asc') {
        const sorted = categoryName(a, names).localeCompare(categoryName(b, names))
        if (sorted !== 0) {
          return sorted
        }
      }

      if (sortBy === 'category-desc') {
        const sorted = categoryName(b, names).localeCompare(categoryName(a, names))
        if (sorted !== 0) {
          return sorted
        }
      }

      const time1 = observationTimestamp(a)
      const time2 = observationTimestamp(b)

      if(!time1 && time2) return 1
      if(time1 && !time2) return -1
      
      if (sortBy === 'oldest') {
        return time1 - time2
      } else {
        return time2 - time1
      }
    })
  }, [observations, names, search, categorySelected, siteSelected, staffSelected, syncSelected, startDate, endDate, sortBy])

  function clearFilters() {
    setSearch('')
    setCategorySelected('')
    setSiteSelected('')
    setStaffSelected('')
    setSyncSelected('')
    setStartDate('')
    setEndDate('')
    setSortBy('newest')
  }

  // Downloads the records currently shown, so the export matches the filters
  async function handleExport() {
    setExporting(true)
    setError(null)
    setNotice(null)
    try {
      const versionIds = [...new Set(observationsDisplayed.map((obs) => obs.categoryVersionId).filter((id): id is string => !!id))]
      const versions = new Map<string, ActivityCategory>()
      await Promise.all(versionIds.map(async (id) => {
        try {
          versions.set(id, await categoryVersion(id))
        } catch {
          // Reported below, so the missing columns are not a surprise
        }
      }))
      const species: SpeciesOption[] = await getSpecies().catch(() => [])
      const csv = observationsToCsv(observationsDisplayed, {
        categoryNames: names.categories,
        versions,
        sites: names.sites,
        staff: names.staff,
        species,
      })
      downloadCsv(exportFilename(), csv)

      const missing = [...new Set(observationsDisplayed
        .filter((obs) => obs.categoryVersionId && !versions.has(obs.categoryVersionId))
        .map((obs) => categoryName(obs, names)))]
      const count = `${observationsDisplayed.length} ${observationsDisplayed.length === 1 ? 'record' : 'records'}`
      if (missing.length) {
        setNotice(`Exported ${count}, but the fields for ${missing.join(', ')} could not be loaded, so those columns are missing. Connect to the internet and export again.`)
        setNoticeIsWarning(true)
      } else {
        setNotice(`Exported ${count}.`)
        setNoticeIsWarning(false)
      }
    } catch {
      setError('The export could not be created. Try again.')
    } finally {
      setExporting(false)
    }
  }

  // For when the problem was fixed elsewhere, e.g. an archived site was restored
  async function handleRetry(obs: LocalObservation) {
    if (!user) return
    setRetryingId(obs.id)
    setNotice(null)
    setError(null)
    try {
      await offlineDb.observations.update(obs.id, { syncStatus: 'pending', lastError: undefined })
      const result = await syncNow(user)
      if (result.needsLogin) setError('Your login has expired. Log in again to upload.')
      else if (result.offline) {
        setNotice('No connection. It will upload when you are back online.')
        setNoticeIsWarning(true)
      }
      setRefresh((count) => count + 1)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setRetryingId(null)
    }
  }

  async function handleDelete(obs: LocalObservation) {
    if (!window.confirm('Delete this observation? This cannot be undone.')) return

    setDeletingId(obs.id)
    setNotice(null)
    setError(null)
    try {
      let message = 'Observation deleted.'
      // Records that were never uploaded only exist on this device
      if (obs.syncStatus && obs.syncStatus !== 'synced' && obs.baseVersion === undefined) {
        await offlineDb.observations.delete(obs.id)
      } else {
        try {
          if (!navigator.onLine) throw new TypeError('Offline')
          await deleteObservation(obs.id)
          await offlineDb.observations.delete(obs.id)
        } catch (err) {
          if (!isNetworkError(err)) throw err
          // Removed from the server by the next sync
          await offlineDb.observations.put({
            ...obs,
            updatedBy: user?.id ?? obs.updatedBy,
            syncStatus: 'pending',
            baseVersion: obs.baseVersion ?? obs.version,
            deleted: true,
          })
          message = 'Observation deleted on this device. It will be removed from the server when you are back online.'
        }
      }
      setObservations((current) => current.filter((o) => o.id !== obs.id))
      setNotice(message)
      setNoticeIsWarning(false)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  if (authLoading || isLoading) {
    return (
      <section className="mx-auto max-w-[720px] px-4 py-5 sm:px-6">
        <p className="rounded-xl bg-[#f0f2ef] px-6 py-10 text-center text-[#52634f]">Loading records…</p>
      </section>
    )
  } else if (!user) {
    return <p className="px-4 py-5 sm:px-6">Please log in to view records.</p>
  }

  return (
    <section className="mx-auto max-w-[720px] space-y-4 px-4 py-5 pb-12 sm:px-6">
      <Link to="/" className="inline-flex items-center text-sm font-semibold text-[#36553a] hover:underline">← Back</Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-[#243c29] sm:text-2xl">Records</h1>
          <p className="text-sm text-[#505c51]">Observations you have recorded, most recently edited first</p>
        </div>
        <Link to="/new-observation" className={primaryButton}>
          <CirclePlus size={18} aria-hidden="true" />New observation
        </Link>
      </div>

      {notice && !noticeIsWarning && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-[#b9cbb5] bg-[#eef3ec] px-3 py-2.5 text-sm font-semibold text-[#304e34]">
          <CircleCheck size={18} className="shrink-0" aria-hidden="true" />{notice}
        </p>
      )}
      {notice && noticeIsWarning && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-[#e3c48f] bg-[#fdf6e7] px-3 py-2.5 text-sm font-semibold text-[#6b4a12]">
          <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />{notice}
        </p>
      )}
      {deviceOnly && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-[#e3c48f] bg-[#fdf6e7] px-3 py-2.5 text-sm font-semibold text-[#6b4a12]">
          <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />Could not reach the server. Showing only the records saved on this device.
        </p>
      )}
      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-[#d8a99b] bg-[#fff2eb] px-3 py-2.5 text-sm text-[#a3261c]">
          <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />Error: {error}
        </p>
      )}

      {observations.length > 0 && (
        <div className="space-y-4 rounded-xl border border-[#e7e7e7] bg-[#f0f0f0] p-4">
          <div>
            <label className="pl-1 mb-1 block text-lg font-semibold text-[#345438]">Search</label>
            <input type='search' className={filterStyle} placeholder='Search for keywords' value={search} onChange={(e) => setSearch(e.target.value)}/>
          </div>
          
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block mb-1 text-sm font-semibold text-[#345438]">Activity Category</label>
              <select className={filterStyle} value={categorySelected} onChange={(e) => setCategorySelected(e.target.value)}>
                <option value = ''>All categories</option>
                {categoryDropdown.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

          
            <div>
              <label className="block mb-1 text-sm font-semibold text-[#345438]">Site</label>
              <select className={filterStyle} value={siteSelected} onChange={(e) => setSiteSelected(e.target.value)}>
                <option value=""> All sites</option>
                {siteDropdown.map(([key, site]) => (
                  <option key={key} value={key}>
                    {site}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-1 text-sm font-semibold text-[#345438]">Staff member</label>
              <select className={filterStyle} value={staffSelected} onChange={(e) => setStaffSelected(e.target.value)}>
                <option value="">All staff</option>
                {staffDropdown.map(([id, name]) => (
                  <option key={id} value={id}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block mb-1 text-sm font-semibold text-[#345438]">Synchronisation status</label>
              <select className={filterStyle} value={syncSelected} onChange={(e) => setSyncSelected(e.target.value)}>
                <option value="">All statuses</option>
                <option value="pending">Pending</option>
                <option value="synced">Synced</option>
                <option value="failed">Failed</option>
              </select>
            </div>

            <div className="min-w-0">
              <label className="block mb-1 text-sm font-semibold text-[#345438]">From date</label>
              <input className={`${filterStyle} box-border min-w-0 max-w-full`} type="date" value={startDate} max={endDate || undefined} onChange={(e) => setStartDate(e.target.value)}/>
            </div>

            <div className="min-w-0">
              <label className="block mb-1 text-sm font-semibold text-[#345438]">To date</label>
              <input className={`${filterStyle} box-border min-w-0 max-w-full`} type="date" value={endDate} min={startDate || undefined} onChange={(e) => setEndDate(e.target.value)}/>
            </div>
          </div>
          <div>
            <label className="block mb-1 text-sm font-semibold text-[#345438]">Sort By</label>
            <select className={filterStyle} value={sortBy} onChange={(e) => setSortBy(e.target.value as SortBy)}>
              <option value="newest">Observation Date: newest to oldest</option>
              <option value="oldest">Observation Date: oldest to newest</option>
              <option value="category-asc">Activity Category: ascending</option>
              <option value="category-desc">Activity Category: descending</option>
            </select>
          </div>
     
          <div> 
            <button className={secondaryButton} type="button" onClick={clearFilters}>Clear Filters</button>
          </div>
        </div>
      )}

      {seesEveryone(user) && observationsDisplayed.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-[#505c51]">Showing {observationsDisplayed.length} {observationsDisplayed.length === 1 ? 'record' : 'records'}</p>
          <button type="button" className={secondaryButton} disabled={exporting} onClick={() => void handleExport()}>
            <Download size={16} aria-hidden="true" />{exporting ? 'Exporting…' : 'Export CSV'}
          </button>
        </div>
      )}

      {observations.length === 0 ? (
        <div className="rounded-xl bg-[#f0f2ef] px-6 py-10 text-center text-[#52634f]">
          <NotepadText className="mx-auto mb-3" size={36} aria-hidden="true" />
          <p>No records yet. Observations you save will appear here.</p>
        </div>
      ) : observationsDisplayed.length === 0 ? (
        <div className="rounded-xl bg-[#f0f2ef] px-6 py-10 text-center text-[#52634f]">
          <p>No observations match with your filters</p>
        </div>
      ) : (
        <ul className="space-y-4">
          {observationsDisplayed.map((obs) => {
            const activity = (obs.categoryId && names.categories.get(obs.categoryId)) || 'No activity selected'
            const place = (obs.siteId && names.sites.get(obs.siteId)) || obs.locationName || 'No location'
            const when = formatDateTime(obs.observedAt) ?? 'No date'
            const staffNames = obs.staffIds?.length
              ? obs.staffIds.map((id) => names.staff.get(id) ?? 'Unknown staff member').join(', ')
              : 'None selected'
            const open = openId === obs.id

            return (
              <li key={obs.id} className={panelStyle}>
                <div className={panelHeadingStyle}>
                  <h2 className="mr-auto text-base font-bold text-[#1c291e]">{activity}</h2>
                  {isDraft(obs) && (
                    <span className={`${badgeStyle} border border-[#d9b75f] bg-[#f6e7c1] text-[#6b4e00]`}>
                      <FilePen size={14} aria-hidden="true" />Draft
                    </span>
                  )}
                  {isFailed(obs) ? (
                    <span className={`${badgeStyle} border border-[#d8a99b] bg-[#fbeceb] text-[#a3261c]`}>
                      <CloudAlert size={14} aria-hidden="true" />Sync status: Failed
                    </span>
                  ) : (
                    <span className={`${badgeStyle} ${isPending(obs) ? 'border border-[#e8b49c] bg-[#fde2d6] text-[#8a3413]' : 'border border-[#9cae9b] bg-white text-[#36553a]'}`}>
                      {isPending(obs) ? <CloudOff size={14} aria-hidden="true" /> : <CloudCheck size={14} aria-hidden="true" />}
                      Sync status: {isPending(obs) ? 'Pending' : 'Synced'}
                    </span>
                  )}
                </div>

                <div className="space-y-3 px-3 py-4 sm:px-5">
                  <div className="grid gap-1.5 text-sm text-[#333a32] sm:grid-cols-2">
                    <p className="flex items-center gap-2"><CalendarDays size={16} className="shrink-0 text-[#36553a]" aria-hidden="true" />{when}</p>
                    <p className="flex items-center gap-2"><MapPin size={16} className="shrink-0 text-[#36553a]" aria-hidden="true" />Site: {place}</p>
                  </div>
                  {obs.notes && <p className="line-clamp-2 text-sm text-[#202820]">{obs.notes}</p>}

                  {isFailed(obs) && (
                    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-[#d8a99b] bg-[#fff2eb] px-3 py-2.5 text-sm text-[#a3261c]">
                      <TriangleAlert size={16} className="shrink-0" aria-hidden="true" />
                      <span className="mr-auto">Could not upload: {obs.lastError || 'the server rejected it.'}</span>
                      <button type="button" disabled={retryingId === obs.id} onClick={() => void handleRetry(obs)} className={secondaryButton}>
                        {retryingId === obs.id ? 'Retrying…' : 'Retry upload'}
                      </button>
                    </div>
                  )}

                  {open && (
                    <><PhotoObservationContext.Provider value={{ id: obs.id, persisted: !isPending(obs) && !isFailed(obs) }}><ObservationPhotos readOnly /></PhotoObservationContext.Provider>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 rounded-lg border border-[#c7cbc5] bg-[#e8e9e7] p-3 text-sm">
                      <dt className="text-xs font-semibold text-[#333a32]">Activity</dt><dd>{activity}</dd>
                      <dt className="text-xs font-semibold text-[#333a32]">Date and time</dt><dd>{when}</dd>
                      <dt className="text-xs font-semibold text-[#333a32]">Site</dt><dd>{place}</dd>
                      <dt className="text-xs font-semibold text-[#333a32]">Coordinates</dt>
                      <dd>{obs.latitude != null && obs.longitude != null 
                        ? `${obs.latitude}, ${obs.longitude} | ${obs.locationAccuracyM !== null 
                        ? `GPS radius accuracy: ${obs.locationAccuracyM?.toFixed(2)}m` 
                        : 'Manual Entry'}` : 'Not recorded'}</dd>
                      <dt className="flex items-center gap-1 text-xs font-semibold text-[#333a32]"><Users size={14} aria-hidden="true" />Staff present</dt><dd>{staffNames}</dd>
                      <dt className="text-xs font-semibold text-[#333a32]">Notes</dt><dd className="whitespace-pre-wrap">{obs.notes || 'None'}</dd>
                      <dt className="text-xs font-semibold text-[#333a32]">Status</dt><dd>{isDraft(obs) ? 'Draft' : 'Complete'}</dd>
                      <dt className="text-xs font-semibold text-[#333a32]">Created</dt><dd>{formatDateTime(obs.createdAt) ?? 'Not recorded'}</dd>
                      <dt className="text-xs font-semibold text-[#333a32]">Last modified</dt><dd>{formatDateTime(obs.updatedAt) ?? 'Not recorded'}</dd>
                    </dl></>
                  )}

                  <div className="grid grid-cols-3 gap-2 border-t border-[#c7cbc5] pt-3">
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setOpenId(open ? null : obs.id)}
                      className={secondaryButton}
                    >
                      {open ? <ChevronUp size={16} aria-hidden="true" /> : <ChevronDown size={16} aria-hidden="true" />}
                      {open ? 'Hide details' : 'View details'}
                    </button>
                    {/* Records saved offline are opened and edited on this device */}
                    <Link to={`/observations/${obs.id}/edit`} className={primaryButton}>
                      <Pencil size={16} aria-hidden="true" />{isDraft(obs) ? 'Continue draft' : 'Edit'}
                    </Link>
                    <button
                      type="button"
                      disabled={deletingId === obs.id}
                      onClick={() => void handleDelete(obs)}
                      className={dangerButton}
                    >
                      <Trash2 size={16} aria-hidden="true" />{deletingId === obs.id ? 'Deleting…' : 'Delete'}
                    </button>
                  </div>
                </div>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
