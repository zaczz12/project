// /api/reviews: observations flagged for a supervisor. Supervisors and administrators only.
//
//   GET  /api/reviews              -> open flags, newest first
//   GET  /api/reviews/:id          -> one flag with both versions or both observations
//   POST /api/reviews/:id/resolve  -> marks a flag as looked at
import { Hono } from 'hono'
import { z } from 'zod'
import { notFound } from '../errors.js'
import { type AppEnv, requireRole } from '../middleware/auth.js'
import type { ReviewService } from './service.js'

const reviewIdParam = z.object({ id: z.uuid() })

function reviewId(params: Record<string, string>) {
  const param = reviewIdParam.safeParse(params)
  if (!param.success) throw notFound('This review item could not be found.')
  return param.data.id
}

export function reviewRoutes(service: ReviewService) {
  // Mounted after requireAuth in app.ts
  const routes = new Hono<AppEnv>()
  routes.use('*', requireRole('supervisor', 'administrator'))

  routes.get('/', async (c) => c.json(await service.listOpen()))

  routes.get('/:id', async (c) => c.json(await service.get(reviewId(c.req.param()))))

  routes.post('/:id/resolve', async (c) => {
    return c.json(await service.resolve(c.get('auth').user, reviewId(c.req.param())))
  })

  return routes
}
