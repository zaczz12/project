import { Hono } from 'hono'
import { z } from 'zod'
import { badRequest } from '../errors.js'
import type { ReferenceRepository } from './repository.js'

const createSpeciesBody = z.object({
  commonName: z.string().trim().min(1).max(200),
  group: z.enum(['bird', 'turtle', 'other']),
})

// Mounted at /api after requireAuth, so these are /api/categories, /api/sites and /api/staff
// and need a logged in user
export function referenceRoutes(repo: ReferenceRepository) {
  const routes = new Hono()

  routes.get('/categories', async (c) => c.json(await repo.listCategories()))
  routes.get('/sites', async (c) => c.json(await repo.listSites()))
  routes.get('/staff', async (c) => c.json(await repo.listStaff()))
  routes.get('/species', async (c) => c.json(await repo.listSpecies()))

  routes.post('/species', async (c) => {
    const body = await c.req.json().catch(() => {
      throw badRequest('invalid_json', 'The request body must be JSON.')
    })

    const result = createSpeciesBody.safeParse(body)
    if (!result.success) {
      throw badRequest('invalid_request', 'Some fields are not valid.', result.error.issues)
    }

    return c.json(await repo.createSpecies(result.data), 201)
  })

  return routes
}
