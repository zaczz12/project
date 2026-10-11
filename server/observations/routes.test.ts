import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { beforeEach, describe, expect, test } from 'vitest'
import { handleError } from '../errors.js'
import { MemoryObservationRepository } from './memory-repository.js'
import { observationRoutes } from './routes.js'

const rangerId = randomUUID()
const categoryId = randomUUID()
const categoryVersionId = randomUUID()
const siteId = randomUUID()

let repo: MemoryObservationRepository
let app: Hono

beforeEach(() => {
  repo = new MemoryObservationRepository()
  repo.categoryVersions.set(categoryId, [categoryVersionId])
  repo.siteIds.add(siteId)
  repo.userIds.add(rangerId)
  app = new Hono()
    .basePath('/api')
    .route('/observations', observationRoutes(repo))
    .onError(handleError)
})

function send(method: string, path: string, body?: unknown, userId = rangerId) {
  return app.request(`/api/observations${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-User-Id': userId },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function readJson(res: Response) {
  return res.json() as Promise<Record<string, unknown>>
}

function completeBody(overrides: Record<string, unknown> = {}) {
  const now = new Date().toISOString()
  return {
    id: randomUUID(),
    status: 'complete',
    categoryId,
    categoryVersionId,
    observedAt: now,
    siteId,
    staffIds: [rangerId],
    notes: 'Six black swans on the lagoon',
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

describe('POST /api/observations', () => {
  test('creates an observation', async () => {
    const body = completeBody()

    const res = await send('POST', '', body)

    expect(res.status).toBe(201)
    expect(await res.json()).toMatchObject({
      id: body.id,
      status: 'complete',
      notes: 'Six black swans on the lagoon',
      staffIds: [rangerId],
      createdBy: rangerId,
      version: 1,
    })
  })

  test('creates a draft with only the device fields', async () => {
    const now = new Date().toISOString()

    const res = await send('POST', '', { id: randomUUID(), status: 'draft', createdAt: now, updatedAt: now })

    expect(res.status).toBe(201)
    expect((await readJson(res)).status).toBe('draft')
  })

  test('returns 200 when the same observation is uploaded again', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('POST', '', body)

    expect(res.status).toBe(200)
  })

  test('keeps the first upload when the same ID is sent again', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('POST', '', { ...body, notes: 'changed' })

    expect((await readJson(res)).notes).toBe(body.notes)
    expect(repo.observations.size).toBe(1)
  })

  test("returns 409 for an ID used by someone else's observation", async () => {
    const body = completeBody()
    await send('POST', '', body, randomUUID())

    const res = await send('POST', '', body)

    expect(res.status).toBe(409)
  })

  test('returns 400 for an invalid body', async () => {
    const res = await send('POST', '', { ...completeBody(), status: 'finished' })

    expect(res.status).toBe(400)
    expect((await readJson(res)).error).toBe('Invalid observation')
  })

  test('returns 400 when the body is not JSON', async () => {
    const res = await app.request('/api/observations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-User-Id': rangerId },
      body: '{not json',
    })

    expect(res.status).toBe(400)
  })

  test('returns 400 listing the fields a complete observation is missing', async () => {
    const res = await send('POST', '', completeBody({ categoryId: null, categoryVersionId: null }))

    expect(res.status).toBe(400)
    expect((await readJson(res)).details).toEqual({ missing: ['categoryId'] })
  })

  test('removes duplicate staff', async () => {
    const otherId = randomUUID()
    repo.userIds.add(otherId)

    const res = await send('POST', '', completeBody({ staffIds: [rangerId, otherId, rangerId] }))

    expect((await readJson(res)).staffIds).toEqual([rangerId, otherId])
  })

  test('returns 400 for unknown staff', async () => {
    const stranger = randomUUID()

    const res = await send('POST', '', completeBody({ staffIds: [rangerId, stranger] }))

    expect(res.status).toBe(400)
    expect((await readJson(res)).details).toEqual({ staffIds: [stranger] })
  })

  test('returns 400 for an unknown site', async () => {
    const res = await send('POST', '', completeBody({ siteId: randomUUID() }))

    expect(res.status).toBe(400)
  })

  test('returns 400 for a category version from another category', async () => {
    const res = await send('POST', '', completeBody({ categoryVersionId: randomUUID() }))

    expect(res.status).toBe(400)
  })

  test('returns 400 for a category without a version', async () => {
    const res = await send('POST', '', completeBody({ status: 'draft', categoryVersionId: null }))

    expect(res.status).toBe(400)
  })

  test('returns 401 when not logged in', async () => {
    const res = await app.request('/api/observations', { method: 'POST', body: JSON.stringify(completeBody()) })

    expect(res.status).toBe(401)
  })
})

describe('GET /api/observations', () => {
  test("lists the user's observations", async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('GET', '')

    expect(res.status).toBe(200)
    const list = (await res.json()) as { id: string }[]
    expect(list.map((o) => o.id)).toEqual([body.id])
  })

  test("leaves out other users' observations", async () => {
    await send('POST', '', completeBody(), randomUUID())

    const res = await send('GET', '')

    expect(await res.json()).toEqual([])
  })

  test('filters with ?status=draft', async () => {
    const draft = completeBody({ status: 'draft' })
    await send('POST', '', draft)
    await send('POST', '', completeBody())

    const res = await send('GET', '?status=draft')

    const list = (await res.json()) as { id: string }[]
    expect(list.map((o) => o.id)).toEqual([draft.id])
  })

  test('lists the most recently edited first', async () => {
    const older = completeBody({ updatedAt: '2026-10-01T00:00:00Z' })
    const newer = completeBody({ updatedAt: '2026-10-05T00:00:00Z' })
    await send('POST', '', older)
    await send('POST', '', newer)

    const res = await send('GET', '')

    const list = (await res.json()) as { id: string }[]
    expect(list.map((o) => o.id)).toEqual([newer.id, older.id])
  })

  test('returns 400 for an unknown status', async () => {
    const res = await send('GET', '?status=pending')

    expect(res.status).toBe(400)
  })
})

describe('GET /api/observations/:id', () => {
  test('returns the observation', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('GET', `/${body.id}`)

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ id: body.id, notes: body.notes, staffIds: [rangerId] })
  })

  test('returns 404 for an unknown observation', async () => {
    const res = await send('GET', `/${randomUUID()}`)

    expect(res.status).toBe(404)
  })

  test('returns 404 when the ID is not a UUID', async () => {
    const res = await send('GET', '/not-an-id')

    expect(res.status).toBe(404)
  })

  test("returns 403 for someone else's observation", async () => {
    const otherId = randomUUID()
    repo.userIds.add(otherId)
    const body = completeBody({ staffIds: [otherId] })
    await send('POST', '', body, otherId)

    const res = await send('GET', `/${body.id}`)

    expect(res.status).toBe(403)
  })
})
