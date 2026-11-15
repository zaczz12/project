import { Hono, type Context } from 'hono'
import type { z } from 'zod'
import { badRequest, notFound } from '../errors.js'
import { type AppEnv, requireRole } from '../middleware/auth.js'
import type { ObservationService } from './service.js'
import {
  createObservationBody,
  listObservationsQuery,
  observationIdParam,
  updateObservationBody,
} from './validation.js'

async function parseBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const body: unknown = await c.req.json().catch(() => {
    throw badRequest('invalid_json', 'The request body must be JSON.')
  })
  const result = schema.safeParse(body)

  // Get all field errors and return in a single message
  if (!result.success) {
    const fieldErrors = result.error.issues.map((issue) => {
      const path = issue.path.map(String).join('.') || 'request body'
      return `${path}: ${issue.message}`
    })
    throw badRequest(
      'invalid_request',
      `The following details are invalid:\n${fieldErrors.join('\n')}`,
      result.error.issues,
    )
  }
  return result.data
}

// An ID that is not a UUID cannot match an observation
function idParam(c: Context) {
  const result = observationIdParam.safeParse(c.req.param())
  if (!result.success) {
    throw notFound('This observation could not be found.')
  }
  return result.data.id
}

export function observationRoutes(service: ObservationService) {
  // Mounted after requireAuth in app.ts, so every route here has a logged in user
  const routes = new Hono<AppEnv>()

  routes.get('/', async (c) => {
    const query = listObservationsQuery.safeParse(c.req.query())
    if (!query.success) {
      throw badRequest('invalid_request', 'The filter is not valid.', query.error.issues)
    }
    return c.json(await service.list(c.get('auth').user, query.data.status))
  })

  routes.get('/:id', async (c) => {
    return c.json(await service.get(c.get('auth').user, idParam(c)))
  })

  // Read only: there is no route that changes or removes history
  routes.get('/:id/history', requireRole('supervisor', 'administrator'), async (c) => {
    return c.json(await service.history(idParam(c)))
  })

  routes.post('/', async (c) => {
    const input = await parseBody(c, createObservationBody)
    const { observation, created } = await service.create(c.get('auth').user, input)
    return c.json(observation, created ? 201 : 200)
  })

  routes.patch('/:id', async (c) => {
    const id = idParam(c)
    const input = await parseBody(c, updateObservationBody)
    return c.json(await service.update(c.get('auth').user, id, input))
  })

  routes.delete('/:id', async (c) => {
    await service.delete(c.get('auth').user, idParam(c))
    return c.body(null, 204)
  })

  return routes
}
