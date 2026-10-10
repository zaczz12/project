import { Hono, type Context } from 'hono'
import type { z } from 'zod'
import { badRequest } from '../errors.js'
import { requireUser, type AuthEnv } from '../middleware/current-user.js'
import type { ObservationRepository } from './repository.js'
import { createObservationBody } from './validation.js'

async function parseBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const body: unknown = await c.req.json().catch(() => {
    throw badRequest('Request body must be JSON')
  })
  const result = schema.safeParse(body)
  if (!result.success) {
    throw badRequest('Invalid observation', result.error.issues)
  }
  return result.data
}

export function observationRoutes(repo: ObservationRepository) {
  const routes = new Hono<AuthEnv>()

  routes.use(requireUser)

  routes.post('/', async (c) => {
    const input = await parseBody(c, createObservationBody)
    const user = c.get('user')
    const observation = await repo.insert({ ...input, createdBy: user.id, updatedBy: user.id })
    return c.json(observation, 201)
  })

  return routes
}
