import { Hono, type Context } from 'hono'
import type { z } from 'zod'
import { badRequest, notFound } from '../errors.js'
import { requireUser, type AuthEnv } from '../middleware/current-user.js'
import type { ObservationService } from './service.js'
import {
  createObservationBody,
  listObservationsQuery,
  observationIdParam,
  updateObservationBody,
} from './validation.js'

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

// An ID that is not a UUID cannot match an observation
function idParam(c: Context) {
  const result = observationIdParam.safeParse(c.req.param())
  if (!result.success) {
    throw notFound('Observation not found')
  }
  return result.data.id
}

export function observationRoutes(service: ObservationService) {
  const routes = new Hono<AuthEnv>()

  routes.use(requireUser)

  routes.get('/', async (c) => {
    const query = listObservationsQuery.safeParse(c.req.query())
    if (!query.success) {
      throw badRequest('Invalid query', query.error.issues)
    }
    return c.json(await service.list(c.get('user'), query.data.status))
  })

  routes.get('/:id', async (c) => {
    return c.json(await service.get(c.get('user'), idParam(c)))
  })

  routes.post('/', async (c) => {
    const input = await parseBody(c, createObservationBody)
    const { observation, created } = await service.create(c.get('user'), input)
    return c.json(observation, created ? 201 : 200)
  })

  routes.patch('/:id', async (c) => {
    const id = idParam(c)
    const input = await parseBody(c, updateObservationBody)
    return c.json(await service.update(c.get('user'), id, input))
  })

  routes.delete('/:id', async (c) => {
    await service.delete(c.get('user'), idParam(c))
    return c.body(null, 204)
  })

  return routes
}
