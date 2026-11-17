import { photoRoutes } from './photos/routes.js'
import { sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { createAuthController } from './controllers/auth.controller.js'
import { dashboardRoutes } from './dashboard/routes.js'
import { getDb } from './db/client.js'
import { handleError } from './errors.js'
import { DrizzleMapRepository } from './map/repository.js'
import { mapRoutes } from './map/routes.js'
import { type AppEnv, requireAuth } from './middleware/auth.js'
import { DrizzleObservationRepository } from './observations/repository.js'
import { observationRoutes } from './observations/routes.js'
import { ObservationService } from './observations/service.js'
import { DrizzleReferenceRepository } from './reference/repository.js'
import { referenceRoutes } from './reference/routes.js'
import { categoryDefinitionRoutes } from './reference/categories.js'
import { type AuthRepository, drizzleAuthRepository } from './repositories/auth.repository.js'
import { DrizzleReviewRepository } from './reviews/repository.js'
import { reviewRoutes } from './reviews/routes.js'
import { ReviewService } from './reviews/service.js'
import { createAuthService } from './services/auth.service.js'
import { DrizzleUserRepository } from './users/repository.js'
import { userRoutes } from './users/routes.js'
import { UserService } from './users/service.js'

export type AppDependencies = {
  authRepository: AuthRepository
}

// Tests pass in-memory repositories
export function createApp({ authRepository }: AppDependencies = { authRepository: drizzleAuthRepository }) {
  const app = new Hono<AppEnv>().basePath('/api')

  const authService = createAuthService(authRepository)

  app.get('/health', (c) => c.json({ status: 'ok' }))

  // Checks the API can reach the database. Error details are logged, not returned.
  app.get('/health/db', async (c) => {
    try {
      await getDb().execute(sql`select 1`)
      return c.json({ database: 'ok' })
    } catch (err) {
      console.error('Database health check failed:', err)
      return c.json({ database: 'error' }, 503)
    }
  })

  app.route('/auth', createAuthController(authService))

  // All routes registered below require a logged in user
  app.use('*', requireAuth(authService))

  const observations = new ObservationService(new DrizzleObservationRepository())
  app.route('/observations', photoRoutes(observations))
  app.route('/observations', observationRoutes(observations))
  app.route('/users', userRoutes(new UserService(new DrizzleUserRepository())))
  app.route('/reviews', reviewRoutes(new ReviewService(new DrizzleReviewRepository(), new DrizzleObservationRepository())))
  app.route('/', referenceRoutes(new DrizzleReferenceRepository()))
  app.route('/category-definitions', categoryDefinitionRoutes())
  app.route('/dashboard', dashboardRoutes())
  app.route('/map', mapRoutes(new DrizzleMapRepository()))

  app.onError(handleError)

  return app
}

const app = createApp()

export default app
