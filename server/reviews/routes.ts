// /api/reviews: observations flagged for a supervisor. Supervisors and administrators only.
//
//   GET  /api/reviews              -> open flags, newest first
//   POST /api/reviews/:id/resolve  -> marks a flag as looked at
import { Hono } from 'hono'
import { z } from 'zod'
import { notFound } from '../errors.js'
import { type AppEnv, requireRole } from '../middleware/auth.js'
import type { ReviewService } from './service.js'

const reviewIdParam = z.object({ id: z.uuid() })

export function reviewRoutes(service: ReviewService) {
  // Mounted after requireAuth in app.ts
  const routes = new Hono<AppEnv>()
  routes.use('*', requireRole('supervisor', 'administrator'))

  routes.get('/', async (c) => c.json(await service.listOpen()))

  routes.post('/:id/resolve', async (c) => {
    const param = reviewIdParam.safeParse(c.req.param())
    if (!param.success) throw notFound('This review item could not be found.')
    return c.json(await service.resolve(c.get('auth').user, param.data.id))
  })

  return routes
}
