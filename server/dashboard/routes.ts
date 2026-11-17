import { Hono } from 'hono'
import { and, asc, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client.js'
import { categories, categoryVersions, observations, reviewFlags, sites, species, users } from '../db/schema.js'
import { badRequest } from '../errors.js'
import { type AppEnv, requireRole } from '../middleware/auth.js'
import { speciesRecorded, tallySpecies, type Field } from './species.js'

// Buckets are counted in the field team's time zone, not the server's
const TIME_ZONE = 'Australia/Sydney'
const DAY = 24 * 60 * 60 * 1000

const periodQuery = z.object({ days: z.enum(['7', '30', '90', '365']).default('30') })

type Row = {
  id: string
  status: 'draft' | 'complete'
  when: Date
  observedAt: Date | null
  locationName: string | null
  siteName: string | null
  categoryName: string | null
  recordedBy: string
  categoryVersionId: string | null
  data: Record<string, unknown>
}

const listItem = (row: Pick<Row, 'id' | 'status' | 'observedAt' | 'categoryName' | 'siteName' | 'locationName' | 'recordedBy'>) => ({
  id: row.id,
  status: row.status,
  observedAt: row.observedAt,
  categoryName: row.categoryName,
  place: row.siteName ?? row.locationName,
  recordedBy: row.recordedBy,
})

const localDate = (date: Date) => date.toLocaleDateString('en-CA', { timeZone: TIME_ZONE })

// Daily for short periods, weekly for 90 days and monthly for a year
function bucketKey(date: Date, days: number) {
  const day = localDate(date)
  if (days === 365) return day.slice(0, 7)
  if (days === 90) {
    const weekday = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7
    return localDate(new Date(new Date(`${day}T12:00:00Z`).getTime() - weekday * DAY))
  }
  return day
}

function overTime(rows: Row[], days: number, from: Date, to: Date) {
  const counts = new Map<string, number>()
  for (let time = from.getTime(); time <= to.getTime(); time += DAY) {
    counts.set(bucketKey(new Date(time), days), 0)
  }
  for (const row of rows) {
    const key = bucketKey(row.when, days)
    counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return [...counts].map(([start, count]) => ({ start, count }))
}

function byLocation(rows: Row[]) {
  const counts = new Map<string, number>()
  for (const row of rows) {
    const name = row.siteName ?? row.locationName ?? 'No location'
    counts.set(name, (counts.get(name) ?? 0) + 1)
  }
  return [...counts]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 8)
}

// Mounted at /api/dashboard after requireAuth. Rangers see a summary of their own observations,
// supervisors and administrators see everyone's, the same as GET /api/observations (W18DAPPLE-3).
export function dashboardRoutes() {
  const routes = new Hono<AppEnv>()

  routes.get('/', async (c) => {
    const parsed = periodQuery.safeParse(c.req.query())
    if (!parsed.success) throw badRequest('invalid_request', 'Choose a period of 7, 30, 90 or 365 days.')
    const days = Number(parsed.data.days)
    const user = c.get('auth').user
    const everyone = user.role === 'supervisor' || user.role === 'administrator'

    const to = new Date()
    const from = new Date(to.getTime() - (days - 1) * DAY)
    // Drafts may not have a date yet, so they count from when they were started
    const when = sql<Date>`coalesce(${observations.observedAt}, ${observations.createdAt})`

    const rows: Row[] = await getDb()
      .select({
        id: observations.id,
        status: observations.status,
        when,
        observedAt: observations.observedAt,
        locationName: observations.locationName,
        siteName: sites.name,
        categoryName: categories.name,
        recordedBy: users.displayName,
        categoryVersionId: observations.categoryVersionId,
        data: observations.data,
      })
      .from(observations)
      .innerJoin(users, eq(users.id, observations.createdBy))
      .leftJoin(sites, eq(sites.id, observations.siteId))
      .leftJoin(categories, eq(categories.id, observations.categoryId))
      .where(
        and(
          isNull(observations.deletedAt),
          everyone ? undefined : eq(observations.createdBy, user.id),
          gte(when, from.toISOString()),
        ),
      )
      .orderBy(sql`${when} desc`)

    // coalesce comes back from the driver as a string
    for (const row of rows) row.when = new Date(row.when)

    const db = getDb()
    const versionIds = [...new Set(rows.flatMap((row) => row.categoryVersionId ?? []))]
    const [versions, speciesNames, flagged] = await Promise.all([
      versionIds.length
        ? db.select({ id: categoryVersions.id, fields: categoryVersions.fields }).from(categoryVersions).where(inArray(categoryVersions.id, versionIds))
        : [],
      db.select({ id: species.id, name: species.commonName }).from(species),
      // Sync conflicts and possible duplicates waiting for a supervisor. Not limited to the period.
      everyone
        ? db
            .select({
              id: observations.id,
              status: observations.status,
              observedAt: observations.observedAt,
              categoryName: categories.name,
              siteName: sites.name,
              locationName: observations.locationName,
              recordedBy: users.displayName,
              reason: reviewFlags.reason,
            })
            .from(reviewFlags)
            .innerJoin(observations, eq(observations.id, reviewFlags.observationId))
            .innerJoin(users, eq(users.id, observations.createdBy))
            .leftJoin(sites, eq(sites.id, observations.siteId))
            .leftJoin(categories, eq(categories.id, observations.categoryId))
            .where(and(isNull(reviewFlags.resolvedAt), isNull(observations.deletedAt)))
            .orderBy(desc(reviewFlags.createdAt))
        : [],
    ])
    const fieldsByVersion = new Map(versions.map((version) => [version.id, version.fields as Field[]]))
    const drafts = rows.filter((row) => row.status === 'draft')

    return c.json({
      days,
      scope: everyone ? 'all' : 'own',
      totals: {
        total: rows.length,
        complete: rows.filter((row) => row.status === 'complete').length,
        draft: drafts.length,
      },
      overTime: overTime(rows, days, from, to),
      byLocation: byLocation(rows),
      species: tallySpecies(
        rows.map((row) => ({ fields: row.categoryVersionId ? fieldsByVersion.get(row.categoryVersionId) : undefined, data: row.data })),
        new Map(speciesNames.map((item) => [item.id, item.name])),
      ),
      recent: rows.slice(0, 5).map(listItem),
      attention: {
        drafts: drafts.length,
        flagged: flagged.length,
        items: [
          ...flagged.map((row) => ({ ...listItem(row), reason: row.reason })),
          ...drafts.map((row) => ({ ...listItem(row), reason: 'draft' as const })),
        ].slice(0, 5),
      },
    })
  })

  // Species directory: every species, with how many complete observations it has been recorded in.
  // Covers all time and everyone's observations, so it is for supervisors and administrators.
  routes.get('/species', requireRole('supervisor', 'administrator'), async (c) => {
    const db = getDb()
    const [list, recorded, versions] = await Promise.all([
      db
        .select({
          id: species.id,
          group: species.group,
          commonName: species.commonName,
          scientificName: species.scientificName,
          gamilaraayYuwaalaraayName: species.gamilaraayYuwaalaraayName,
          isActive: species.isActive,
          needsReview: species.needsReview,
        })
        .from(species)
        .orderBy(asc(sql`lower(${species.commonName})`)),
      db
        .select({ categoryVersionId: observations.categoryVersionId, data: observations.data })
        .from(observations)
        .where(and(eq(observations.status, 'complete'), isNull(observations.deletedAt))),
      db.select({ id: categoryVersions.id, fields: categoryVersions.fields }).from(categoryVersions),
    ])
    const fieldsByVersion = new Map(versions.map((version) => [version.id, version.fields as Field[]]))

    // Observations saved online can hold a species name instead of its ID
    const byName = new Map<string, string>()
    for (const item of list) {
      for (const name of [item.commonName, item.scientificName]) {
        if (name && !byName.has(name.toLowerCase())) byName.set(name.toLowerCase(), item.id)
      }
    }
    const ids = new Set(list.map((item) => item.id))

    const counts = new Map<string, number>()
    for (const row of recorded) {
      const fields = row.categoryVersionId && fieldsByVersion.get(row.categoryVersionId)
      if (!fields) continue
      const seen = new Set<string>()
      for (const value of speciesRecorded(fields, row.data)) {
        const id = ids.has(value) ? value : byName.get(value.trim().toLowerCase())
        if (id) seen.add(id)
      }
      for (const id of seen) counts.set(id, (counts.get(id) ?? 0) + 1)
    }

    return c.json(list.map((item) => ({ ...item, observations: counts.get(item.id) ?? 0 })))
  })

  return routes
}
