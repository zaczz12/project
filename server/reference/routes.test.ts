import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { describe, expect, test } from 'vitest'
import { handleError } from '../errors.js'
import type { CategoryOption, ReferenceRepository, SiteOption, StaffOption } from './repository.js'
import { referenceRoutes } from './routes.js'

const category: CategoryOption = {
  id: randomUUID(),
  name: 'Bird Survey',
  description: null,
  isBuiltIn: true,
  categoryVersionId: randomUUID(),
  version: 2,
  fields: [{ key: 'birdCount', type: 'number' }],
}
const site: SiteOption = { id: randomUUID(), name: 'Gingie Reserve', description: null, latitude: -30.1, longitude: 148.1 }
const staff: StaffOption = { id: randomUUID(), displayName: 'Test Ranger', role: 'ranger' }

const repo: ReferenceRepository = {
  listCategories: async () => [category],
  listSites: async () => [site],
  listStaff: async () => [staff],
}

const app = new Hono().basePath('/api').route('/', referenceRoutes(repo)).onError(handleError)

function get(path: string, headers: Record<string, string> = { 'X-User-Id': randomUUID() }) {
  return app.request(`/api${path}`, { headers })
}

describe('reference lists', () => {
  test('GET /api/categories returns categories with their latest version', async () => {
    const res = await get('/categories')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([category])
  })

  test('GET /api/sites returns the monitoring sites', async () => {
    const res = await get('/sites')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([site])
  })

  test('GET /api/staff returns staff without login details', async () => {
    const res = await get('/staff')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([staff])
  })

  test.each(['/categories', '/sites', '/staff'])('GET /api%s returns 401 when not logged in', async (path) => {
    const res = await get(path, {})

    expect(res.status).toBe(401)
  })
})
