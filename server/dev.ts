// Local development only: runs the API on Node. Vercel uses api/index.ts instead.
import { serve } from '@hono/node-server'
import app from './app.js'

const port = 3000

serve({ fetch: app.fetch, port }, (info) => {
  console.log(`API running at http://localhost:${info.port}/api`)
})
