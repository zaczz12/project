// Runs the whole app on one port: the API under /api and the built frontend from dist/.
// Used by the Docker image. Vercel uses api/index.ts, and local development uses dev.ts.
import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import api from './app.js'

const app = new Hono()

app.all('/api/*', (c) => api.fetch(c.req.raw))
app.use('*', serveStatic({ root: './dist' }))
// Page addresses such as /records are routed by the React app
app.get('*', serveStatic({ path: './dist/index.html' }))

const port = Number(process.env.PORT) || 3000

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`App running at http://localhost:${info.port}`)
})
