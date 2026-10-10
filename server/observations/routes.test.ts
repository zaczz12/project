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

  test('returns 401 when not logged in', async () => {
    const res = await app.request('/api/observations', { method: 'POST', body: JSON.stringify(completeBody()) })

    expect(res.status).toBe(401)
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
    const body = completeBody({ staffIds: [otherId] })
    await send('POST', '', body, otherId)

    const res = await send('GET', `/${body.id}`)

    expect(res.status).toBe(403)
  })
})
