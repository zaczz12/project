import { createMiddleware } from 'hono/factory'
import { z } from 'zod'

export type CurrentUser = { id: string }

export type AuthEnv = { Variables: { user: CurrentUser } }

const userId = z.uuid()

// TEMPORARY until login is built (W18DAPPLE-1). The client sends the logged in
// user's ID in the X-User-Id header and it is trusted as is. Replace this with a
// session check; routes only rely on c.get('user'), so they will not need to change.
export const requireUser = createMiddleware<AuthEnv>(async (c, next) => {
  const parsed = userId.safeParse(c.req.header('x-user-id'))
  if (!parsed.success) {
    return c.json({ error: 'Not logged in' }, 401)
  }
  c.set('user', { id: parsed.data })
  await next()
})
