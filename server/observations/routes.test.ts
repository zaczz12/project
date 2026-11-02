import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { beforeEach, describe, expect, test } from 'vitest'
import { handleError } from '../errors.js'
import type { AppEnv } from '../middleware/auth.js'
import type { AuthContext, UserRole } from '../services/auth.service.js'
import { MemoryObservationRepository } from './memory-repository.js'
import { observationRoutes } from './routes.js'
import { ObservationService } from './service.js'

const rangerId = randomUUID()
const categoryId = randomUUID()
const categoryVersionId = randomUUID()
const siteId = randomUUID()

let repo: MemoryObservationRepository
let app: Hono<AppEnv>

beforeEach(() => {
  repo = new MemoryObservationRepository()
  repo.categoryVersions.set(categoryId, [categoryVersionId])
  repo.siteIds.add(siteId)
  repo.userIds.add(rangerId)
  app = new Hono<AppEnv>()
    .basePath('/api')
    // Stands in for requireAuth: logs in the user named in the X-Test-User header,
    // with the role in X-Test-Role (a ranger if not sent)
    .use('*', async (c, next) => {
      c.set('auth', loggedIn(c.req.header('X-Test-User') ?? rangerId, (c.req.header('X-Test-Role') ?? 'ranger') as UserRole))
      await next()
    })
    .route('/observations', observationRoutes(new ObservationService(repo)))
    .onError(handleError)
})

function loggedIn(id: string, role: UserRole): AuthContext {
  return {
    user: { id, username: role, displayName: `Test ${role}`, role, mustChangePassword: false },
    sessionId: randomUUID(),
    expiresAt: new Date(Date.now() + 60_000),
  }
}

function send(method: string, path: string, body?: unknown, userId = rangerId) {
  return app.request(`/api/observations${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Test-User': userId },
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
    expect(await readJson(res)).toMatchObject({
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

  test('returns 400 for an invalid body', async () => {
    const res = await send('POST', '', { ...completeBody(), status: 'finished' })

    expect(res.status).toBe(400)
    expect((await readJson(res)).error).toBe('invalid_request')
  })

  test('returns 400 when the body is not JSON', async () => {
    const res = await app.request('/api/observations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{not json',
    })

    expect(res.status).toBe(400)
    expect((await readJson(res)).error).toBe('invalid_json')
  })

  test('returns 400 listing the fields a complete observation is missing', async () => {
    const res = await send('POST', '', completeBody({ categoryId: null, categoryVersionId: null }))

    expect(res.status).toBe(400)
    expect(await readJson(res)).toMatchObject({ error: 'missing_required_fields', details: { missing: ['categoryId'] } })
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

  test('filters drafts with ?status=draft', async () => {
    const now = new Date().toISOString()
    const draft = { id: randomUUID(), status: 'draft', createdAt: now, updatedAt: now }
    await send('POST', '', draft)
    await send('POST', '', completeBody())

    const res = await send('GET', '?status=draft')

    const list = (await res.json()) as { id: string }[]
    expect(list.map((o) => o.id)).toEqual([draft.id])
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
    expect((await readJson(res)).error).toBe('not_found')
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
    expect((await readJson(res)).error).toBe('not_permitted')
  })
})

describe('PATCH /api/observations/:id', () => {
  test('edits the observation and the change is there when reopened', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('PATCH', `/${body.id}`, { notes: 'Seven black swans' })

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ notes: 'Seven black swans', version: 2 })
    const reopened = await send('GET', `/${body.id}`)
    expect((await readJson(reopened)).notes).toBe('Seven black swans')
  })

  test('returns 200 with the conflict when the device edited an older version', async () => {
    const body = completeBody()
    await send('POST', '', body)
    await send('PATCH', `/${body.id}`, { notes: 'Edited online', updatedAt: '2026-10-09T18:00:00+11:00' })

    const res = await send('PATCH', `/${body.id}`, {
      notes: 'Edited offline',
      updatedAt: '2026-10-09T12:00:00+11:00',
      baseVersion: 1,
    })

    expect(res.status).toBe(200)
    const json = await readJson(res)
    expect(json).toMatchObject({ notes: 'Edited online', version: 2, conflict: { kept: 'theirs' } })
    expect((json.conflict as { message: string }).message).toContain('their changes were kept')
  })

  test('returns 400 for a baseVersion that is not a positive whole number', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('PATCH', `/${body.id}`, { notes: 'x', baseVersion: 0 })

    expect(res.status).toBe(400)
    expect((await readJson(res)).error).toBe('invalid_request')
  })

  test('ignores fields that cannot be edited', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('PATCH', `/${body.id}`, { createdBy: randomUUID(), version: 99 })

    expect(await res.json()).toMatchObject({ createdBy: rangerId, version: 2 })
  })

  test('returns 400 for an invalid body', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('PATCH', `/${body.id}`, { observedAt: 'yesterday' })

    expect(res.status).toBe(400)
  })

  test('returns 404 for an unknown observation', async () => {
    const res = await send('PATCH', `/${randomUUID()}`, { notes: 'Missing' })

    expect(res.status).toBe(404)
  })
})

describe('DELETE /api/observations/:id', () => {
  test('deletes the observation', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('DELETE', `/${body.id}`)

    expect(res.status).toBe(204)
    expect((await send('GET', `/${body.id}`)).status).toBe(404)
  })

  test('returns 404 for an unknown observation', async () => {
    const res = await send('DELETE', `/${randomUUID()}`)

    expect(res.status).toBe(404)
  })
})

describe('GET /api/observations/:id/history', () => {
  function history(id: string, role: UserRole) {
    return app.request(`/api/observations/${id}/history`, { headers: { 'X-Test-User': randomUUID(), 'X-Test-Role': role } })
  }

  test.each(['supervisor', 'administrator'] as const)('lists every version for a %s', async (role) => {
    repo.names.set(rangerId, 'Test Ranger')
    const body = completeBody()
    await send('POST', '', body)
    await send('PATCH', `/${body.id}`, { notes: 'Seven black swans' })

    const res = await history(body.id, role)

    expect(res.status).toBe(200)
    const entries = (await res.json()) as Record<string, unknown>[]
    expect(entries).toMatchObject([
      { version: 1, action: 'created', changedBy: rangerId, changedByName: 'Test Ranger' },
      { version: 2, action: 'updated', changedBy: rangerId, snapshot: { notes: 'Seven black swans' } },
    ])
    expect(entries[0]).toHaveProperty('changedAt')
  })

  test('returns 403 for a ranger, even for their own observation', async () => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await send('GET', `/${body.id}/history`)

    expect(res.status).toBe(403)
    expect((await readJson(res)).error).toBe('not_permitted')
  })

  test('still shows the history of a deleted observation', async () => {
    const body = completeBody()
    await send('POST', '', body)
    await send('DELETE', `/${body.id}`)

    const res = await history(body.id, 'supervisor')

    expect(res.status).toBe(200)
    expect(((await res.json()) as { action: string }[]).map((e) => e.action)).toEqual(['created', 'deleted'])
  })

  test('returns 404 for an unknown observation', async () => {
    const res = await history(randomUUID(), 'supervisor')

    expect(res.status).toBe(404)
  })

  test.each(['PATCH', 'PUT', 'DELETE'])('has no %s route, so history cannot be edited', async (method) => {
    const body = completeBody()
    await send('POST', '', body)

    const res = await app.request(`/api/observations/${body.id}/history`, {
      method,
      headers: { 'Content-Type': 'application/json', 'X-Test-Role': 'administrator' },
      body: method === 'DELETE' ? undefined : '{}',
    })

    expect(res.status).toBe(404)
    expect(await repo.listHistory(body.id)).toHaveLength(1)
  })
})
