import { Hono } from 'hono'
import type { ReferenceRepository } from './repository.js'

// Mounted at /api after requireAuth, so these are /api/categories, /api/sites and /api/staff
// and need a logged in user
export function referenceRoutes(repo: ReferenceRepository) {
  const routes = new Hono()

  routes.get('/categories', async (c) => c.json(await repo.listCategories()))
  routes.get('/sites', async (c) => c.json(await repo.listSites()))
  routes.get('/staff', async (c) => c.json(await repo.listStaff()))
  routes.get('/species', async (c) => c.json(await repo.listSpecies()))

  return routes
}
