// /api/users: staff account management. Administrators only (W18DAPPLE-3).
//
//   GET   /api/users               -> list of users
//   POST  /api/users               { username, displayName, email?, role, password, temporary }
//   PATCH /api/users/:id           { displayName?, email?, role?, isActive? }
//   PUT   /api/users/:id/password  { password, temporary }
import { Hono, type Context } from 'hono'
import type { z } from 'zod'
import { badRequest, notFound } from '../errors.js'
import { type AppEnv, requireRole } from '../middleware/auth.js'
import type { UserService } from './service.js'
import { createUserBody, setPasswordBody, updateUserBody, userIdParam } from './validation.js'

async function parseBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const body: unknown = await c.req.json().catch(() => {
    throw badRequest('invalid_json', 'The request body must be JSON.')
  })
  const result = schema.safeParse(body)
  if (!result.success) {
    throw badRequest('invalid_request', 'Some fields are not valid.', result.error.issues)
  }
  return result.data
}

function idParam(c: Context) {
  const result = userIdParam.safeParse(c.req.param())
  if (!result.success) throw notFound('This user could not be found.')
  return result.data.id
}

export function userRoutes(service: UserService) {
  // Mounted after requireAuth in app.ts
  const routes = new Hono<AppEnv>()
  routes.use('*', requireRole('administrator'))

  routes.get('/', async (c) => c.json(await service.list()))

  routes.post('/', async (c) => {
    const input = await parseBody(c, createUserBody)
    return c.json(await service.create(input), 201)
  })

  routes.patch('/:id', async (c) => {
    const id = idParam(c)
    const input = await parseBody(c, updateUserBody)
    return c.json(await service.update(c.get('auth').user.id, id, input))
  })

  routes.put('/:id/password', async (c) => {
    const id = idParam(c)
    const input = await parseBody(c, setPasswordBody)
    return c.json(await service.setPassword(id, input))
  })

  return routes
}
