import { Hono, type Context } from 'hono'
import type { z } from 'zod'
import { badRequest, forbidden, notFound } from '../errors.js'
import { requireUser, type AuthEnv, type CurrentUser } from '../middleware/current-user.js'
import type { ObservationRepository } from './repository.js'
import {
  createObservationBody,
  listObservationsQuery,
  missingRequiredFields,
  observationIdParam,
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

// Rangers can only see observations they created. Wider access for
// supervisors and administrators comes with W18DAPPLE-3.
async function findOwn(repo: ObservationRepository, user: CurrentUser, id: string) {
  const observation = await repo.findById(id)
  if (!observation || observation.deletedAt) {
    throw notFound('Observation not found')
  }
  if (observation.createdBy !== user.id) {
    throw forbidden('You can only access observations you created')
  }
  return observation
}

export function observationRoutes(repo: ObservationRepository) {
  const routes = new Hono<AuthEnv>()

  routes.use(requireUser)

  routes.get('/', async (c) => {
    const query = listObservationsQuery.safeParse(c.req.query())
    if (!query.success) {
      throw badRequest('Invalid query', query.error.issues)
    }
    return c.json(await repo.listByCreator(c.get('user').id, query.data.status))
  })

  routes.get('/:id', async (c) => {
    return c.json(await findOwn(repo, c.get('user'), idParam(c)))
  })

  routes.post('/', async (c) => {
    const input = await parseBody(c, createObservationBody)
    if (input.status === 'complete') {
      const missing = missingRequiredFields(input)
      if (missing.length > 0) {
        throw badRequest('Observation is missing required fields', { missing })
      }
    }
    const user = c.get('user')
    const observation = await repo.insert({ ...input, createdBy: user.id, updatedBy: user.id })
    return c.json(observation, 201)
  })

  return routes
}
