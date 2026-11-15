import type { AuthUser } from '../auth/api'
import { apiRequest, isNetworkError } from './api'
import { getCategories, getSites, getStaff } from './observationsApi'
import { deviceStorageAvailable, offlineDb } from './offlineDb'
import { seesEveryone } from './sync'
import type { MonitoringSite } from '../types/observation'

// Sites and observations for the map (W18DAPPLE-51)

export type MapPeriod = 7 | 30 | 90 | 365 | 'all'

export const MAP_PERIODS: { days: MapPeriod; label: string }[] = [
  { days: 7, label: '7 days' },
  { days: 30, label: '30 days' },
  { days: 90, label: '90 days' },
  { days: 365, label: '12 months' },
  { days: 'all', label: 'All time' },
]

export type MapSite = {
  id: string
  name: string
  description: string | null
  latitude: number
  longitude: number
}

export type MapObservation = {
  id: string
  status: 'draft' | 'complete'
  observedAt: string | null
  categoryId: string | null
  categoryName: string | null
  place: string | null
  recordedBy: string
  latitude: number
  longitude: number
}

export type MapData = {
  days: MapPeriod
  // 'own' for Rangers, 'all' for supervisors and administrators
  scope: 'own' | 'all'
  sites: MapSite[]
  observations: MapObservation[]
  // Observations in the period that have no coordinates, so are not on the map
  withoutCoordinates: number
  // Set when the server could not be reached and only what is on this device is shown
  fromDevice?: boolean
}

export const getMapData = (days: MapPeriod, categoryId?: string) => {
  const query = new URLSearchParams({ days: String(days) })
  if (categoryId) query.set('categoryId', categoryId)
  return apiRequest<MapData>(`/map?${query}`)
}

const DAY = 24 * 60 * 60 * 1000

async function names<T extends { id: string }>(load: () => Promise<T[]>, label: (item: T) => string) {
  try {
    return new Map((await load()).map((item) => [item.id, label(item)]))
  } catch {
    return new Map<string, string>()
  }
}

// The same as the server's answer, from the observations saved on this device and the cached
// site list. Used when there is no connection, so the page still shows something useful.
export async function getDeviceMapData(viewer: AuthUser, days: MapPeriod, categoryId?: string): Promise<MapData> {
  const [categories, siteNames, staff, siteList] = await Promise.all([
    names(getCategories, (c) => c.name),
    names(getSites, (s) => s.name),
    names(getStaff, (s) => s.displayName),
    getSites().catch((): MonitoringSite[] => []),
  ])
  const everyone = seesEveryone(viewer)
  const from = days === 'all' ? null : Date.now() - (days - 1) * DAY

  const onDevice = deviceStorageAvailable ? await offlineDb.observations.toArray().catch(() => []) : []
  const matching = onDevice.filter((obs) => {
    const when = new Date(obs.observedAt ?? obs.createdAt).getTime()
    return (
      !obs.deleted &&
      (everyone || obs.createdBy === viewer.id) &&
      (from === null || when >= from) &&
      (!categoryId || obs.categoryId === categoryId)
    )
  })
  const located = matching.filter((obs) => typeof obs.latitude === 'number' && typeof obs.longitude === 'number')

  return {
    days,
    scope: everyone ? 'all' : 'own',
    fromDevice: true,
    sites: siteList.flatMap((site): MapSite[] =>
      typeof site.latitude === 'number' && typeof site.longitude === 'number'
        ? [{ id: site.id, name: site.name, description: site.description, latitude: site.latitude, longitude: site.longitude }]
        : [],
    ),
    observations: located.map((obs) => ({
      id: obs.id,
      status: obs.status,
      observedAt: obs.observedAt,
      categoryId: obs.categoryId,
      categoryName: (obs.categoryId && categories.get(obs.categoryId)) || null,
      place: (obs.siteId && siteNames.get(obs.siteId)) || obs.locationName,
      recordedBy: staff.get(obs.createdBy) ?? (obs.createdBy === viewer.id ? viewer.displayName : 'Unknown'),
      latitude: obs.latitude!,
      longitude: obs.longitude!,
    })),
    withoutCoordinates: matching.length - located.length,
  }
}

// Asks the server, and falls back to this device's copy when there is no connection
export async function loadMapData(viewer: AuthUser, days: MapPeriod, categoryId?: string) {
  try {
    return await getMapData(days, categoryId)
  } catch (err) {
    if (!isNetworkError(err)) throw err
    return getDeviceMapData(viewer, days, categoryId)
  }
}
