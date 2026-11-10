import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { beforeEach, describe, expect, test } from 'vitest'
import { handleError } from '../errors.js'
import type { AppEnv } from '../middleware/auth.js'
import type { AuthContext, UserRole } from '../services/auth.service.js'
import { MemoryReferenceRepository } from './memory-repository.js'
import type { CategoryOption, StaffOption } from './repository.js'
import { referenceRoutes } from './routes.js'

const userId = randomUUID()
const category: CategoryOption = {
  id: randomUUID(),
  name: 'Bird Survey',
  description: null,
  isBuiltIn: true,
  categoryVersionId: randomUUID(),
  version: 2,
  fields: [{ key: 'birdCount', type: 'number' }],
}
const staff: StaffOption = { id: randomUUID(), displayName: 'Test Ranger', role: 'ranger' }

let repo: MemoryReferenceRepository
let app: Hono<AppEnv>

beforeEach(() => {
  repo = new MemoryReferenceRepository()
  repo.categories = [category]
  repo.staff = [staff]
  repo.names.set(userId, 'Test User')
  app = new Hono<AppEnv>()
    .basePath('/api')
    // Stands in for requireAuth: the role comes from the X-Test-Role header
    .use('*', async (c, next) => {
      c.set('auth', loggedIn((c.req.header('X-Test-Role') ?? 'ranger') as UserRole))
      await next()
    })
    .route('/', referenceRoutes(repo))
    .onError(handleError)
})

function loggedIn(role: UserRole): AuthContext {
  return {
    user: { id: userId, username: role, displayName: `Test ${role}`, role, mustChangePassword: false },
    sessionId: randomUUID(),
    expiresAt: new Date(Date.now() + 60_000),
  }
}

function send(method: string, path: string, role: UserRole = 'administrator', body?: unknown) {
  return app.request(`/api${path}`, {
    method,
    headers: { 'X-Test-Role': role, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

async function json<T = Record<string, unknown>>(res: Response) {
  return (await res.json()) as T
}

describe('reference lists', () => {
  test('GET /api/categories returns categories with their latest version', async () => {
    const res = await send('GET', '/categories', 'ranger')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([category])
  })

  test('GET /api/sites returns the active monitoring sites', async () => {
    const site = repo.addSite({ name: 'Gingie Reserve', latitude: -30.1, longitude: 148.1 })
    repo.addSite({ name: 'Old Site', isActive: false })

    const res = await send('GET', '/sites', 'ranger')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([
      { id: site.id, name: 'Gingie Reserve', description: null, latitude: -30.1, longitude: 148.1 },
    ])
  })

  test('GET /api/staff returns staff without login details', async () => {
    const res = await send('GET', '/staff', 'ranger')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([staff])
  })

  test('GET /api/species returns active species, including ones waiting for review', async () => {
    const galah = repo.addSpecies({ commonName: 'Galah', scientificName: 'Eolophus roseicapilla' })
    repo.addSpecies({ commonName: 'Emu', needsReview: true })
    repo.addSpecies({ commonName: 'Typo', isActive: false })

    const res = await send('GET', '/species', 'ranger')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([
      expect.objectContaining({ commonName: 'Emu', needsReview: true }),
      {
        id: galah.id,
        group: 'bird',
        commonName: 'Galah',
        scientificName: 'Eolophus roseicapilla',
        gamilaraayYuwaalaraayName: null,
        needsReview: false,
      },
    ])
  })
})

describe('POST /api/species', () => {
  test('a species added by a Ranger can be used straight away but needs review', async () => {
    const res = await send('POST', '/species', 'ranger', { commonName: ' New Bird ', group: 'bird' })

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ commonName: 'New Bird', group: 'bird', needsReview: true })
    expect([...repo.species.values()][0]).toMatchObject({ createdBy: userId, needsReview: true })
  })

  test('a supervisor adding a species also needs review', async () => {
    const res = await send('POST', '/species', 'supervisor', { commonName: 'New Bird', group: 'bird' })

    expect(await json(res)).toMatchObject({ needsReview: true })
  })

  test('a species added by an administrator does not need review', async () => {
    const res = await send('POST', '/species', 'administrator', {
      commonName: 'Murray River Turtle',
      group: 'turtle',
      scientificName: 'Emydura macquarii',
      gamilaraayYuwaalaraayName: '',
    })

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({
      needsReview: false,
      scientificName: 'Emydura macquarii',
      gamilaraayYuwaalaraayName: null,
    })
  })

  test('returns the existing species when the name is already in the list', async () => {
    const galah = repo.addSpecies({ commonName: 'Galah' })

    const res = await send('POST', '/species', 'ranger', { commonName: 'galah', group: 'bird' })

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ id: galah.id, needsReview: false })
    expect(repo.species.size).toBe(1)
  })

  test('the same name in another group is a different species', async () => {
    repo.addSpecies({ commonName: 'Unknown', group: 'bird' })

    const res = await send('POST', '/species', 'ranger', { commonName: 'Unknown', group: 'turtle' })

    expect(res.status).toBe(201)
  })

  test('returns 400 without a name', async () => {
    const res = await send('POST', '/species', 'ranger', { commonName: ' ', group: 'bird' })

    expect(res.status).toBe(400)
    expect(await json(res)).toMatchObject({ error: 'invalid_request' })
  })
})

describe('managing species', () => {
  test('GET /api/species/all lists archived species and who added each one', async () => {
    repo.addSpecies({ commonName: 'Typo', isActive: false, needsReview: true, createdBy: userId, createdByName: 'Test User' })

    const res = await send('GET', '/species/all')

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject([{ commonName: 'Typo', isActive: false, needsReview: true, createdByName: 'Test User' }])
  })

  test('an administrator can edit a species', async () => {
    const galah = repo.addSpecies({ commonName: 'Galh' })

    const res = await send('PATCH', `/species/${galah.id}`, 'administrator', {
      commonName: 'Galah',
      gamilaraayYuwaalaraayName: 'Gilaa',
    })

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ commonName: 'Galah', gamilaraayYuwaalaraayName: 'Gilaa', scientificName: null })
  })

  test('only the fields sent are changed', async () => {
    const galah = repo.addSpecies({ commonName: 'Galah', scientificName: 'Eolophus roseicapilla' })

    await send('PATCH', `/species/${galah.id}`, 'administrator', { isActive: false })

    expect(repo.species.get(galah.id)).toMatchObject({ isActive: false, scientificName: 'Eolophus roseicapilla' })
  })

  test('an administrator can approve a species someone else added', async () => {
    const emu = repo.addSpecies({ commonName: 'Emu', needsReview: true })

    const res = await send('PATCH', `/species/${emu.id}`, 'administrator', { needsReview: false })

    expect(res.status).toBe(200)
    expect(repo.species.get(emu.id)?.needsReview).toBe(false)
  })

  test('a species cannot be marked as needing review again', async () => {
    const emu = repo.addSpecies({ commonName: 'Emu' })

    const res = await send('PATCH', `/species/${emu.id}`, 'administrator', { needsReview: true })

    expect(res.status).toBe(400)
  })

  test('returns 409 when the new name is already used in the group', async () => {
    repo.addSpecies({ commonName: 'Galah' })
    const other = repo.addSpecies({ commonName: 'Corella' })

    const res = await send('PATCH', `/species/${other.id}`, 'administrator', { commonName: 'GALAH' })

    expect(res.status).toBe(409)
    expect(await json(res)).toMatchObject({ error: 'name_taken' })
  })

  test('returns 404 for an unknown species', async () => {
    const res = await send('PATCH', `/species/${randomUUID()}`, 'administrator', { isActive: false })

    expect(res.status).toBe(404)
  })

  test.each<UserRole>(['ranger', 'supervisor'])('a %s cannot list or edit species', async (role) => {
    const galah = repo.addSpecies({ commonName: 'Galah' })

    const list = await send('GET', '/species/all', role)
    const edit = await send('PATCH', `/species/${galah.id}`, role, { commonName: 'Changed' })

    expect(list.status).toBe(403)
    expect(edit.status).toBe(403)
    expect(await json(edit)).toMatchObject({ error: 'not_permitted' })
    expect(repo.species.get(galah.id)?.commonName).toBe('Galah')
  })
})

describe('managing sites', () => {
  test('GET /api/sites/all includes archived sites', async () => {
    repo.addSite({ name: 'Old Site', isActive: false })

    const res = await send('GET', '/sites/all')

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject([{ name: 'Old Site', isActive: false }])
  })

  test('an administrator can add a site', async () => {
    const res = await send('POST', '/sites', 'administrator', {
      name: 'Namoi River Bend',
      description: 'East bank',
      latitude: -30.02,
      longitude: 148.12,
    })

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ name: 'Namoi River Bend', latitude: -30.02, longitude: 148.12, isActive: true })
  })

  test('a site can be added without coordinates', async () => {
    const res = await send('POST', '/sites', 'administrator', { name: 'Somewhere' })

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({ latitude: null, longitude: null, description: null })
  })

  test('needs both coordinates or neither', async () => {
    const res = await send('POST', '/sites', 'administrator', { name: 'Half', latitude: -30 })

    expect(res.status).toBe(400)
  })

  test('rejects coordinates out of range', async () => {
    const res = await send('POST', '/sites', 'administrator', { name: 'Far', latitude: -95, longitude: 148 })

    expect(res.status).toBe(400)
  })

  test('returns 409 when the name is already used', async () => {
    repo.addSite({ name: 'Gingie Reserve' })

    const res = await send('POST', '/sites', 'administrator', { name: 'gingie reserve' })

    expect(res.status).toBe(409)
    expect(await json(res)).toMatchObject({ error: 'name_taken' })
  })

  test('an administrator can edit and archive a site', async () => {
    const site = repo.addSite({ name: 'Site 1', latitude: -30, longitude: 148 })

    const res = await send('PATCH', `/sites/${site.id}`, 'administrator', { name: 'Gingie Reserve', isActive: false })

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ name: 'Gingie Reserve', isActive: false, latitude: -30 })
  })

  test('coordinates can be cleared together but not one at a time', async () => {
    const site = repo.addSite({ name: 'Site 1', latitude: -30, longitude: 148 })

    const one = await send('PATCH', `/sites/${site.id}`, 'administrator', { latitude: null })
    const both = await send('PATCH', `/sites/${site.id}`, 'administrator', { latitude: null, longitude: null })

    expect(one.status).toBe(400)
    expect(both.status).toBe(200)
    expect(repo.sites.get(site.id)).toMatchObject({ latitude: null, longitude: null })
  })

  test('returns 404 for an unknown site', async () => {
    const res = await send('PATCH', `/sites/${randomUUID()}`, 'administrator', { name: 'X' })

    expect(res.status).toBe(404)
  })

  test.each<UserRole>(['ranger', 'supervisor'])('a %s cannot add or edit sites', async (role) => {
    const site = repo.addSite({ name: 'Site 1' })

    const list = await send('GET', '/sites/all', role)
    const add = await send('POST', '/sites', role, { name: 'New' })
    const edit = await send('PATCH', `/sites/${site.id}`, role, { name: 'Changed' })

    expect([list.status, add.status, edit.status]).toEqual([403, 403, 403])
    expect(repo.sites.size).toBe(1)
  })
})
