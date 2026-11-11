// Database access for the map of observations and sites (W18DAPPLE-51).
import { and, asc, count, eq, gte, isNotNull, isNull, or, sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { categories, observations, sites, users } from '../db/schema.js'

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
  observedAt: Date | null
  categoryId: string | null
  categoryName: string | null
  siteName: string | null
  locationName: string | null
  recordedBy: string
  latitude: number
  longitude: number
}

export type MapFilter = {
  // Only this user's observations. Undefined for everyone's.
  createdBy?: string
  // Observed (or for drafts without a date, started) on or after this time
  from?: Date
  categoryId?: string
}

export interface MapRepository {
  // Active sites that have coordinates
  listSites(): Promise<MapSite[]>
  // Observations with coordinates, newest first
  listObservations(filter: MapFilter): Promise<MapObservation[]>
  // Observations matching the filter that have no coordinates, so are not on the map
  countWithoutCoordinates(filter: MapFilter): Promise<number>
}

// Drafts may not have a date yet, so they count from when they were started, like the dashboard
const when = sql<Date>`coalesce(${observations.observedAt}, ${observations.createdAt})`

function matching({ createdBy, from, categoryId }: MapFilter) {
  return and(
    isNull(observations.deletedAt),
    createdBy ? eq(observations.createdBy, createdBy) : undefined,
    from ? gte(when, from.toISOString()) : undefined,
    categoryId ? eq(observations.categoryId, categoryId) : undefined,
  )
}

const hasCoordinates = and(isNotNull(observations.latitude), isNotNull(observations.longitude))

export class DrizzleMapRepository implements MapRepository {
  async listSites() {
    const rows = await getDb()
      .select({
        id: sites.id,
        name: sites.name,
        description: sites.description,
        latitude: sites.latitude,
        longitude: sites.longitude,
      })
      .from(sites)
      .where(and(eq(sites.isActive, true), isNotNull(sites.latitude), isNotNull(sites.longitude)))
      .orderBy(asc(sites.name))
    return rows as MapSite[]
  }

  async listObservations(filter: MapFilter) {
    const rows = await getDb()
      .select({
        id: observations.id,
        status: observations.status,
        observedAt: observations.observedAt,
        categoryId: observations.categoryId,
        categoryName: categories.name,
        siteName: sites.name,
        locationName: observations.locationName,
        recordedBy: users.displayName,
        latitude: observations.latitude,
        longitude: observations.longitude,
      })
      .from(observations)
      .innerJoin(users, eq(users.id, observations.createdBy))
      .leftJoin(sites, eq(sites.id, observations.siteId))
      .leftJoin(categories, eq(categories.id, observations.categoryId))
      .where(and(matching(filter), hasCoordinates))
      .orderBy(sql`${when} desc`)
    return rows as MapObservation[]
  }

  async countWithoutCoordinates(filter: MapFilter) {
    const [row] = await getDb()
      .select({ count: count() })
      .from(observations)
      .where(and(matching(filter), or(isNull(observations.latitude), isNull(observations.longitude))))
    return row?.count ?? 0
  }
}
