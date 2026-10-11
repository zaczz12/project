import { Hono } from 'hono'
import { requireUser, type AuthEnv } from '../middleware/current-user.js'
import type { ReferenceRepository } from './repository.js'

// Mounted at /api, so these are /api/categories, /api/sites and /api/staff
export function referenceRoutes(repo: ReferenceRepository) {
  const routes = new Hono<AuthEnv>()

  routes.use('/categories', requireUser)
  routes.use('/sites', requireUser)
  routes.use('/staff', requireUser)

  routes.get('/categories', async (c) => c.json(await repo.listCategories()))
  routes.get('/sites', async (c) => c.json(await repo.listSites()))
  routes.get('/staff', async (c) => c.json(await repo.listStaff()))

  return routes
}
