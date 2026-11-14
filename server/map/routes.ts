// /api/map: monitoring sites and observations with coordinates, for the Maps page and the
// map panel on the Reports dashboard (W18DAPPLE-51).
//
//   GET /api/map?days=30&categoryId=<uuid>
//
// days is 7, 30, 90 or 365 (the dashboard periods), or all. Rangers see their own observations,
// supervisors and administrators see everyone's, the same as GET /api/observations (W18DAPPLE-3).
// Sites are shown to everyone, since they are on the observation form anyway.
import { Hono } from 'hono'
import { z } from 'zod'
import { badRequest } from '../errors.js'
import type { AppEnv } from '../middleware/auth.js'
import type { MapFilter, MapRepository } from './repository.js'

const DAY = 24 * 60 * 60 * 1000

const mapQuery = z.object({
  days: z.enum(['7', '30', '90', '365', 'all']).default('30'),
  categoryId: z.uuid().optional(),
})

export function mapRoutes(repo: MapRepository) {
  // Mounted after requireAuth in app.ts
  const routes = new Hono<AppEnv>()

  routes.get('/', async (c) => {
    const parsed = mapQuery.safeParse(c.req.query())
    if (!parsed.success) {
      throw badRequest('invalid_request', 'Choose a period of 7, 30, 90 or 365 days, or all, and a valid activity.')
    }
    const { days, categoryId } = parsed.data
    const user = c.get('auth').user
    const everyone = user.role === 'supervisor' || user.role === 'administrator'

    // Same period as the dashboard: today and the days before it
    const filter: MapFilter = {
      createdBy: everyone ? undefined : user.id,
      from: days === 'all' ? undefined : new Date(Date.now() - (Number(days) - 1) * DAY),
      categoryId,
    }

    const [sites, observations, withoutCoordinates] = await Promise.all([
      repo.listSites(),
      repo.listObservations(filter),
      repo.countWithoutCoordinates(filter),
    ])

    return c.json({
      days: days === 'all' ? 'all' : Number(days),
      scope: everyone ? 'all' : 'own',
      sites,
      observations: observations.map(({ siteName, locationName, ...obs }) => ({ ...obs, place: siteName ?? locationName })),
      withoutCoordinates,
    })
  })

  return routes
}
