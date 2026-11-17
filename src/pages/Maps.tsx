import { useEffect, useState } from 'react'
import { ChevronRight, CloudOff, Map as MapIcon, TriangleAlert } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import ObservationMap from '../components/ObservationMap'
import { formatMapDate } from '../components/mapPopups'
import { errorMessage } from '../helper/api'
import { loadMapData, MAP_PERIODS, type MapData, type MapPeriod } from '../helper/mapApi'
import { getCategories } from '../helper/observationsApi'
import type { ActivityCategory } from '../types/observation'

const panelStyle = 'min-w-0 rounded-xl border border-[#dfe4dc] bg-white p-4 sm:p-5'
const headingStyle = 'mb-3 text-base font-bold text-[#243c29]'
const inputStyle =
  'mt-1 min-h-11 w-full rounded-lg border border-[#91a390] bg-white px-3 text-base outline-none focus:outline-2 focus:outline-[#36553a]'

function parsePeriod(value: string | null): MapPeriod {
  return MAP_PERIODS.find((p) => String(p.days) === value)?.days ?? 30
}

// Monitoring sites and observations with coordinates on a map (W18DAPPLE-51)
export default function Maps() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const days = parsePeriod(params.get('days'))
  const categoryId = params.get('category') ?? ''
  const [data, setData] = useState<MapData | null>(null)
  const [categories, setCategories] = useState<ActivityCategory[]>([])
  const [error, setError] = useState('')

  useEffect(() => {
    getCategories().then(setCategories).catch(() => {})
  }, [])

  useEffect(() => {
    if (!user) return
    let active = true
    loadMapData(user, days, categoryId || undefined)
      .then((result) => {
        if (!active) return
        setData(result)
        setError('')
      })
      .catch((err) => active && setError(errorMessage(err)))
    return () => {
      active = false
    }
  }, [user, days, categoryId])

  function setFilter(key: 'days' | 'category', value: string) {
    setParams(
      (current) => {
        const next = new URLSearchParams(current)
        if (value) next.set(key, value)
        else next.delete(key)
        return next
      },
      { replace: true },
    )
  }

  const observations = data?.observations ?? []
  const sites = data?.sites ?? []

  return (
    <section className="mx-auto max-w-[960px] space-y-5 px-4 py-5 pb-12 sm:px-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-xl font-bold text-[#243c29] sm:text-2xl">
            <MapIcon size={24} aria-hidden="true" />Maps & Locations
          </h1>
          <p className="text-sm text-[#505c51]">
            {data?.scope === 'all' ? 'Observations recorded by the whole team, and monitoring sites' : 'Observations you have recorded, and monitoring sites'}
          </p>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block text-sm font-semibold text-[#36553a]">
          Period
          <select value={String(days)} onChange={(event) => setFilter('days', event.target.value)} className={inputStyle}>
            {MAP_PERIODS.map((p) => <option key={p.days} value={String(p.days)}>{p.label}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold text-[#36553a]">
          Activity
          <select value={categoryId} onChange={(event) => setFilter('category', event.target.value)} className={inputStyle}>
            <option value="">All activities</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
      </div>

      {error && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-[#d8a99b] bg-[#fff2eb] px-3 py-2.5 text-sm text-[#a3261c]">
          <TriangleAlert size={18} className="shrink-0" aria-hidden="true" />{error}
        </p>
      )}
      {data?.fromDevice && (
        <p role="status" className="flex items-center gap-2 rounded-lg bg-[#f0f2ef] px-3 py-2.5 text-sm text-[#52634f]">
          <CloudOff size={18} className="shrink-0" aria-hidden="true" />
          You are offline, so only observations saved on this device are shown.
        </p>
      )}

      <ObservationMap sites={sites} observations={observations} onOpen={(id) => navigate(`/observations/${id}/edit`)} label="Map of observations and monitoring sites" />

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-[#333a32]">
        <span className="flex items-center gap-2"><span className="block size-4 rounded-full border-2 border-white bg-[#304e34] shadow" aria-hidden="true" />Observation</span>
        <span className="flex items-center gap-2"><span className="block size-4 rounded-full border-2 border-white bg-[#b7791f] shadow" aria-hidden="true" />Draft</span>
        <span className="flex items-center gap-2"><span className="block size-3.5 rotate-45 rounded-sm border-2 border-[#304e34] bg-white" aria-hidden="true" />Monitoring site</span>
        {data && (
          <span className="text-[#52634f] sm:ml-auto">
            {observations.length} on the map
            {data.withoutCoordinates > 0 && ` · ${data.withoutCoordinates} without coordinates not shown`}
          </span>
        )}
      </div>

      <div className="grid gap-4 md:grid-cols-[3fr_2fr]">
        <div className={panelStyle}>
          <h2 className={headingStyle}>Observations on the map ({observations.length})</h2>
          {!data && !error && <p className="text-sm text-[#52634f]">Loading…</p>}
          {data && observations.length === 0 && <p className="text-sm text-[#52634f]">No observations with coordinates in this period.</p>}
          <ul className="divide-y divide-[#e4e8e3]">
            {observations.map((obs) => (
              <li key={obs.id}>
                <Link to={`/observations/${obs.id}/edit`} className="flex items-center gap-3 py-3 text-[#304e34] hover:bg-[#f0f2ef]">
                  <span className="min-w-0 flex-1">
                    <span className="font-semibold">{obs.categoryName ?? 'No activity selected'}</span>
                    {obs.status === 'draft' && <span className="ml-2 rounded-full bg-[#f6e7c1] px-2 py-0.5 text-xs font-semibold text-[#6b4e00]">Draft</span>}
                    <span className="block text-sm text-[#52634f]">
                      {formatMapDate(obs.observedAt)} · {obs.place ?? 'No location'}
                      {data?.scope === 'all' && ` · ${obs.recordedBy}`}
                    </span>
                  </span>
                  <ChevronRight className="size-5 shrink-0" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        </div>
        <div className={`${panelStyle} self-start`}>
          <h2 className={headingStyle}>Monitoring sites ({sites.length})</h2>
          {data && sites.length === 0 && <p className="text-sm text-[#52634f]">No sites with coordinates yet.</p>}
          <ul className="space-y-2 text-sm">
            {sites.map((site) => (
              <li key={site.id}>
                <span className="font-semibold text-[#304e34]">{site.name}</span>
                <span className="block text-xs text-[#52634f]">{site.latitude.toFixed(4)}, {site.longitude.toFixed(4)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}
