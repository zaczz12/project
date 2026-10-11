import { sql } from 'drizzle-orm'
import { Hono } from 'hono'
import { getDb } from './db/client.js'
import { handleError } from './errors.js'
import { DrizzleObservationRepository } from './observations/repository.js'
import { observationRoutes } from './observations/routes.js'
import { ObservationService } from './observations/service.js'
import { DrizzleReferenceRepository } from './reference/repository.js'
import { referenceRoutes } from './reference/routes.js'

const app = new Hono().basePath('/api')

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

app.route('/observations', observationRoutes(new ObservationService(new DrizzleObservationRepository())))

app.route('/', referenceRoutes(new DrizzleReferenceRepository()))

app.onError(handleError)

export default app
