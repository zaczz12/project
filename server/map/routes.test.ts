import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { beforeEach, describe, expect, test } from 'vitest'
import { handleError } from '../errors.js'
import type { AppEnv } from '../middleware/auth.js'
import type { AuthContext, UserRole } from '../services/auth.service.js'
import type { MapFilter, MapObservation, MapRepository, MapSite } from './repository.js'
import { mapRoutes } from './routes.js'

const userId = randomUUID()
const otherId = randomUUID()
const birdSurvey = randomUUID()
const turtleSurvey = randomUUID()
const DAY = 24 * 60 * 60 * 1000

const site: MapSite = { id: randomUUID(), name: 'Bird Survey Site 1', description: null, latitude: -30.01, longitude: 148.1 }

type Stored = MapObservation & { createdBy: string; createdAt: Date; deleted?: boolean }

// Applies the filter the same way the database query does
class FakeMapRepository implements MapRepository {
  observations: Stored[] = []

  add(fields: Partial<Stored>) {
    const now = new Date()
    this.observations.push({
      id: randomUUID(),
      status: 'complete',
      observedAt: now,
      categoryId: birdSurvey,
      categoryName: 'Bird Survey',
      siteName: 'Bird Survey Site 1',
      locationName: null,
      recordedBy: 'Kevin B',
      latitude: -30.02,
      longitude: 148.11,
      createdBy: userId,
      createdAt: now,
      ...fields,
    })
  }

  private matching(filter: MapFilter) {
    return this.observations.filter(
      (o) =>
        !o.deleted &&
        (!filter.createdBy || o.createdBy === filter.createdBy) &&
        (!filter.from || (o.observedAt ?? o.createdAt) >= filter.from) &&
        (!filter.categoryId || o.categoryId === filter.categoryId),
    )
  }

  async listSites() {
    return [site]
  }

  async listObservations(filter: MapFilter) {
    return this.matching(filter)
      .filter((o) => o.latitude !== null && o.longitude !== null)
      .map((o): MapObservation => {
        const copy: Partial<Stored> = { ...o }
        delete copy.createdBy
        delete copy.createdAt
        delete copy.deleted
        return copy as MapObservation
      })
  }

  async countWithoutCoordinates(filter: MapFilter) {
    return this.matching(filter).filter((o) => o.latitude === null || o.longitude === null).length
  }
}

let repo: FakeMapRepository
let app: Hono<AppEnv>

beforeEach(() => {
  repo = new FakeMapRepository()
  app = new Hono<AppEnv>()
    .basePath('/api')
    // Stands in for requireAuth: the role comes from the X-Test-Role header
    .use('*', async (c, next) => {
      c.set('auth', loggedIn((c.req.header('X-Test-Role') ?? 'ranger') as UserRole))
      await next()
    })
    .route('/map', mapRoutes(repo))
    .onError(handleError)
})

function loggedIn(role: UserRole): AuthContext {
  return {
    user: { id: userId, username: role, displayName: `Test ${role}`, role, mustChangePassword: false },
    sessionId: randomUUID(),
    expiresAt: new Date(Date.now() + 60_000),
  }
}

async function get(query = '', role: UserRole = 'ranger') {
  const res = await app.request(`/api/map${query}`, { headers: { 'X-Test-Role': role } })
  return { status: res.status, body: (await res.json()) as Record<string, unknown> & { observations: { id: string }[] } }
}

describe('GET /api/map', () => {
  test('returns sites and observations with coordinates', async () => {
    repo.add({ id: 'obs-1' } as Partial<Stored>)

    const { status, body } = await get()

    expect(status).toBe(200)
    expect(body).toMatchObject({
      days: 30,
      scope: 'own',
      sites: [site],
      observations: [
        { id: 'obs-1', categoryName: 'Bird Survey', place: 'Bird Survey Site 1', latitude: -30.02, longitude: 148.11, recordedBy: 'Kevin B' },
      ],
      withoutCoordinates: 0,
    })
  })

  test('uses the typed location name when there is no site', async () => {
    repo.add({ siteName: null, locationName: 'Namoi River bend' })

    const { body } = await get()

    expect(body.observations).toMatchObject([{ place: 'Namoi River bend' }])
  })

  test('leaves observations without coordinates off the map but counts them', async () => {
    repo.add({})
    repo.add({ latitude: null as unknown as number, longitude: null as unknown as number })

    const { body } = await get()

    expect(body.observations).toHaveLength(1)
    expect(body.withoutCoordinates).toBe(1)
  })

  test("a Ranger only sees their own observations, a supervisor sees everyone's", async () => {
    repo.add({ createdBy: userId })
    repo.add({ createdBy: otherId })

    expect((await get('', 'ranger')).body).toMatchObject({ scope: 'own', observations: [{}] })
    expect((await get('', 'supervisor')).body.observations).toHaveLength(2)
  })

  test('filters by period', async () => {
    repo.add({ observedAt: new Date(Date.now() - 3 * DAY) })
    repo.add({ observedAt: new Date(Date.now() - 20 * DAY) })
    repo.add({ observedAt: new Date(Date.now() - 200 * DAY) })

    expect((await get('?days=7')).body.observations).toHaveLength(1)
    expect((await get('?days=30')).body.observations).toHaveLength(2)
    expect((await get('?days=365')).body.observations).toHaveLength(3)
  })

  test('filters by activity', async () => {
    repo.add({ categoryId: birdSurvey })
    repo.add({ categoryId: turtleSurvey, categoryName: 'Turtle Survey' })

    const { body } = await get(`?categoryId=${turtleSurvey}`)

    expect(body.observations).toMatchObject([{ categoryName: 'Turtle Survey' }])
  })

  test.each(['?days=14', '?categoryId=not-a-uuid'])('returns 400 for %s', async (query) => {
    const { status, body } = await get(query)

    expect(status).toBe(400)
    expect(body.error).toBe('invalid_request')
  })
})
