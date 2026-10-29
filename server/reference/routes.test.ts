import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { describe, expect, test } from 'vitest'
import { handleError } from '../errors.js'
import type { CategoryOption, ReferenceRepository, SpeciesOption, SiteOption, StaffOption } from './repository.js'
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
const species: SpeciesOption = { id: randomUUID(), group: 'bird', commonName: 'Galah', scientificName: 'Eolophus roseicapilla' }

const repo: ReferenceRepository = {
  listCategories: async () => [category],
  listSites: async () => [site],
  listStaff: async () => [staff],
  listSpecies: async () => [species]
}

const app = new Hono().basePath('/api').route('/', referenceRoutes(repo)).onError(handleError)

function get(path: string) {
  return app.request(`/api${path}`)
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

  test('GET /api/species returns the available species', async () => {
    const res = await get('/species')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([species])
  })
})
