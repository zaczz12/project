import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { beforeEach, describe, expect, test } from 'vitest'
import { handleError } from '../errors.js'
import type { AppEnv } from '../middleware/auth.js'
import { MemoryObservationRepository } from '../observations/memory-repository.js'
import { ObservationService } from '../observations/service.js'
import type { CreateObservationInput } from '../observations/validation.js'
import type { AuthContext, UserRole } from '../services/auth.service.js'
import { MemoryReviewRepository } from './memory-repository.js'
import { reviewRoutes } from './routes.js'
import { ReviewService } from './service.js'

const ranger = { id: randomUUID() }
const supervisorId = randomUUID()
const categoryId = randomUUID()
const categoryVersionId = randomUUID()
const siteId = randomUUID()

let observations: ObservationService
let repo: MemoryObservationRepository
let app: Hono<AppEnv>

beforeEach(() => {
  repo = new MemoryObservationRepository()
  repo.categoryVersions.set(categoryId, [categoryVersionId])
  repo.siteIds.add(siteId)
  repo.userIds.add(ranger.id)
  observations = new ObservationService(repo)
  app = new Hono<AppEnv>()
    .basePath('/api')
    // Stands in for requireAuth: the role comes from the X-Test-Role header
    .use('*', async (c, next) => {
      c.set('auth', loggedIn((c.req.header('X-Test-Role') ?? 'supervisor') as UserRole))
      await next()
    })
    .route('/reviews', reviewRoutes(new ReviewService(new MemoryReviewRepository(repo), repo)))
    .onError(handleError)
})

function loggedIn(role: UserRole): AuthContext {
  return {
    user: { id: supervisorId, username: role, displayName: `Test ${role}`, role, mustChangePassword: false },
    sessionId: randomUUID(),
    expiresAt: new Date(Date.now() + 60_000),
  }
}

function send(method: string, path: string, role: UserRole = 'supervisor') {
  return app.request(`/api/reviews${path}`, { method, headers: { 'X-Test-Role': role } })
}

function complete(): CreateObservationInput {
  const now = new Date('2026-10-09T09:00:00+11:00')
  return {
    id: randomUUID(),
    status: 'complete',
    categoryId,
    categoryVersionId,
    observedAt: now,
    siteId,
    staffIds: [ranger.id],
    data: {},
    createdAt: now,
    updatedAt: now,
  }
}

// Two matching observations, so the second is flagged as a possible duplicate
async function flagDuplicate() {
  const first = await observations.create(ranger, complete())
  const second = await observations.create(ranger, complete())
  return { first: first.observation, second: second.observation }
}

describe('GET /api/reviews', () => {
  test('lists open flags with their observation', async () => {
    const { first, second } = await flagDuplicate()

    const res = await send('GET', '')

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject([
      {
        reason: 'possible_duplicate',
        observationId: second.id,
        duplicateOfId: first.id,
        resolvedAt: null,
        observation: { id: second.id, siteId, createdBy: ranger.id },
      },
    ])
  })

  test('lists sync conflicts', async () => {
    const input = complete()
    await observations.create(ranger, input)
    await observations.update(ranger, input.id, { notes: 'Online', updatedAt: new Date('2026-10-09T18:00:00+11:00') })
    await observations.update(ranger, input.id, {
      notes: 'Offline',
      updatedAt: new Date('2026-10-09T12:00:00+11:00'),
      baseVersion: 1,
    })

    const res = await send('GET', '')

    const [flag] = (await res.json()) as { reason: string; historyId: string }[]
    expect(flag.reason).toBe('sync_conflict')
    expect(repo.history.find((h) => h.id === flag.historyId)?.snapshot.notes).toBe('Offline')
  })

  test('is available to administrators', async () => {
    const res = await send('GET', '', 'administrator')

    expect(res.status).toBe(200)
  })

  test('returns 403 for a ranger', async () => {
    const res = await send('GET', '', 'ranger')

    expect(res.status).toBe(403)
    expect(((await res.json()) as { error: string }).error).toBe('not_permitted')
  })
})

describe('GET /api/reviews/:id', () => {
  test('shows both observations for a possible duplicate', async () => {
    const { first, second } = await flagDuplicate()
    const [flag] = repo.reviewFlags

    const res = await send('GET', `/${flag.id}`)

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      id: flag.id,
      reason: 'possible_duplicate',
      observation: { id: second.id, staffIds: [ranger.id] },
      duplicateOf: { id: first.id, staffIds: [ranger.id] },
      otherVersion: null,
    })
  })

  test('shows the kept version and the version that was not kept for a sync conflict', async () => {
    const input = complete()
    await observations.create(ranger, input)
    await observations.update(ranger, input.id, { notes: 'Online', updatedAt: new Date('2026-10-09T18:00:00+11:00') })
    await observations.update(ranger, input.id, {
      notes: 'Offline',
      updatedAt: new Date('2026-10-09T12:00:00+11:00'),
      baseVersion: 1,
    })
    const [flag] = repo.reviewFlags

    const res = await send('GET', `/${flag.id}`)

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({
      reason: 'sync_conflict',
      observation: { id: input.id, notes: 'Online', version: 2 },
      otherVersion: { id: flag.historyId, action: 'conflict_copy', version: 1, snapshot: { notes: 'Offline' } },
      duplicateOf: null,
    })
  })

  test('still shows a flag whose observation was deleted', async () => {
    const { second } = await flagDuplicate()
    await observations.delete(ranger, second.id)

    const res = await send('GET', `/${repo.reviewFlags[0].id}`)

    expect(res.status).toBe(200)
    expect(((await res.json()) as { observation: { deletedAt: string | null } }).observation.deletedAt).not.toBeNull()
  })

  test('returns 404 for an unknown flag', async () => {
    const res = await send('GET', `/${randomUUID()}`)

    expect(res.status).toBe(404)
  })

  test('returns 404 for an ID that is not a UUID', async () => {
    const res = await send('GET', '/not-a-uuid')

    expect(res.status).toBe(404)
  })

  test('returns 403 for a ranger', async () => {
    await flagDuplicate()

    const res = await send('GET', `/${repo.reviewFlags[0].id}`, 'ranger')

    expect(res.status).toBe(403)
  })
})

describe('POST /api/reviews/:id/resolve', () => {
  test('resolves the flag and removes it from the list', async () => {
    await flagDuplicate()
    const [flag] = repo.reviewFlags

    const res = await send('POST', `/${flag.id}/resolve`)

    expect(res.status).toBe(200)
    const body = (await res.json()) as { id: string; resolvedBy: string; resolvedAt: string }
    expect(body).toMatchObject({ id: flag.id, resolvedBy: supervisorId })
    expect(Date.now() - new Date(body.resolvedAt).getTime()).toBeLessThan(5_000)
    expect(await (await send('GET', '')).json()).toEqual([])
  })

  test('keeps both observations', async () => {
    const { first, second } = await flagDuplicate()

    await send('POST', `/${repo.reviewFlags[0].id}/resolve`)

    expect(repo.observations.get(first.id)?.deletedAt).toBeNull()
    expect(repo.observations.get(second.id)?.deletedAt).toBeNull()
  })

  test('keeps the first resolution when resolved twice', async () => {
    await flagDuplicate()
    const [flag] = repo.reviewFlags
    const first = (await (await send('POST', `/${flag.id}/resolve`)).json()) as { resolvedAt: string }

    const res = await send('POST', `/${flag.id}/resolve`, 'administrator')

    expect(res.status).toBe(200)
    expect(await res.json()).toMatchObject({ resolvedAt: first.resolvedAt, resolvedBy: supervisorId })
  })

  test('returns 404 for an unknown flag', async () => {
    const res = await send('POST', `/${randomUUID()}/resolve`)

    expect(res.status).toBe(404)
  })

  test('returns 403 for a ranger', async () => {
    await flagDuplicate()

    const res = await send('POST', `/${repo.reviewFlags[0].id}/resolve`, 'ranger')

    expect(res.status).toBe(403)
    expect(repo.reviewFlags[0].resolvedAt).toBeNull()
  })
})
