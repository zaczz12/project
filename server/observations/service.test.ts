import { randomUUID } from 'node:crypto'
import { beforeEach, describe, expect, test } from 'vitest'
import { ApiError } from '../errors.js'
import { MemoryObservationRepository } from './memory-repository.js'
import { ObservationService } from './service.js'
import type { CreateObservationInput } from './validation.js'

const ranger = { id: randomUUID() }
const otherRanger = { id: randomUUID() }
const categoryId = randomUUID()
const categoryVersionId = randomUUID()
const siteId = randomUUID()

let repo: MemoryObservationRepository
let service: ObservationService

beforeEach(() => {
  repo = new MemoryObservationRepository()
  repo.categoryVersions.set(categoryId, [categoryVersionId])
  repo.siteIds.add(siteId)
  repo.userIds.add(ranger.id)
  repo.userIds.add(otherRanger.id)
  service = new ObservationService(repo)
})

function draft(overrides: Partial<CreateObservationInput> = {}): CreateObservationInput {
  const now = new Date()
  return { id: randomUUID(), status: 'draft', staffIds: [], data: {}, createdAt: now, updatedAt: now, ...overrides }
}

function complete(overrides: Partial<CreateObservationInput> = {}): CreateObservationInput {
  return draft({
    status: 'complete',
    categoryId,
    categoryVersionId,
    observedAt: new Date(),
    siteId,
    staffIds: [ranger.id],
    ...overrides,
  })
}

async function expectApiError(promise: Promise<unknown>, status: number) {
  const err = await promise.catch((e: unknown) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect((err as ApiError).status).toBe(status)
  return err as ApiError
}

describe('ObservationService.create', () => {
  test('saves a complete observation', async () => {
    const input = complete({ notes: 'Nest found near the bank' })

    const { observation, created } = await service.create(ranger, input)

    expect(created).toBe(true)
    expect(observation).toMatchObject({
      id: input.id,
      status: 'complete',
      siteId,
      notes: 'Nest found near the bank',
      staffIds: [ranger.id],
      version: 1,
    })
    expect(repo.observations.has(input.id)).toBe(true)
  })

  test('records who created the observation', async () => {
    const { observation } = await service.create(ranger, complete())

    expect(observation.createdBy).toBe(ranger.id)
    expect(observation.updatedBy).toBe(ranger.id)
  })

  test('keeps the times set on the device', async () => {
    const createdAt = new Date('2026-10-01T08:00:00+10:00')
    const updatedAt = new Date('2026-10-01T08:15:00+10:00')

    const { observation } = await service.create(ranger, complete({ createdAt, updatedAt }))

    expect(observation.createdAt).toEqual(createdAt)
    expect(observation.updatedAt).toEqual(updatedAt)
  })

  test('saves a draft with nothing filled in', async () => {
    const { observation } = await service.create(ranger, draft())

    expect(observation.status).toBe('draft')
    expect(observation.categoryId).toBeNull()
  })

  test('accepts a typed location name instead of a site', async () => {
    const { observation } = await service.create(
      ranger,
      complete({ siteId: null, locationName: 'Bridge over the Namoi' }),
    )

    expect(observation.locationName).toBe('Bridge over the Namoi')
  })

  test('rejects a complete observation with missing fields', async () => {
    const err = await expectApiError(
      service.create(ranger, complete({ observedAt: null, staffIds: [], siteId: null })),
      400,
    )

    expect(err.details).toEqual({ missing: ['observedAt', 'staffIds', 'location'] })
  })

  test('removes duplicate staff', async () => {
    const { observation } = await service.create(
      ranger,
      complete({ staffIds: [ranger.id, otherRanger.id, ranger.id] }),
    )

    expect(observation.staffIds).toEqual([ranger.id, otherRanger.id])
  })

  test('rejects unknown staff', async () => {
    const stranger = randomUUID()

    const err = await expectApiError(service.create(ranger, complete({ staffIds: [ranger.id, stranger] })), 400)

    expect(err.details).toEqual({ staffIds: [stranger] })
  })

  test('rejects an unknown site', async () => {
    await expectApiError(service.create(ranger, complete({ siteId: randomUUID() })), 400)
  })

  test('rejects a category version from another category', async () => {
    await expectApiError(service.create(ranger, complete({ categoryVersionId: randomUUID() })), 400)
  })

  test('rejects a category without a version', async () => {
    await expectApiError(service.create(ranger, draft({ categoryId })), 400)
  })

  test('checks references on drafts too', async () => {
    await expectApiError(service.create(ranger, draft({ siteId: randomUUID() })), 400)
  })

  test('returns the existing observation when the same one is uploaded again', async () => {
    const input = complete()
    await service.create(ranger, input)

    const { observation, created } = await service.create(ranger, { ...input, notes: 'changed' })

    expect(created).toBe(false)
    expect(observation.notes).toBeNull()
    expect(repo.observations.size).toBe(1)
  })

  test("rejects an ID used by someone else's observation", async () => {
    const input = complete()
    await service.create(otherRanger, input)

    await expectApiError(service.create(ranger, input), 409)
  })
})

describe('ObservationService.list', () => {
  test("returns only the user's own observations", async () => {
    const mine = await service.create(ranger, complete())
    await service.create(otherRanger, complete())

    const list = await service.list(ranger)

    expect(list.map((o) => o.id)).toEqual([mine.observation.id])
  })

  test('includes drafts', async () => {
    await service.create(ranger, draft())

    const list = await service.list(ranger)

    expect(list).toHaveLength(1)
    expect(list[0].status).toBe('draft')
  })

  test('can be filtered by status', async () => {
    const saved = await service.create(ranger, draft())
    await service.create(ranger, complete())

    const drafts = await service.list(ranger, 'draft')

    expect(drafts.map((o) => o.id)).toEqual([saved.observation.id])
  })

  test('lists the most recently edited first', async () => {
    const older = await service.create(ranger, complete({ updatedAt: new Date('2026-10-01T00:00:00Z') }))
    const newer = await service.create(ranger, complete({ updatedAt: new Date('2026-10-05T00:00:00Z') }))

    const list = await service.list(ranger)

    expect(list.map((o) => o.id)).toEqual([newer.observation.id, older.observation.id])
  })
})

describe('ObservationService.get', () => {
  test('returns everything recorded for the observation', async () => {
    const input = complete({ notes: 'Water level low', data: { birdCount: 12 } })
    await service.create(ranger, input)

    const observation = await service.get(ranger, input.id)

    expect(observation).toMatchObject({
      id: input.id,
      categoryId,
      categoryVersionId,
      siteId,
      notes: 'Water level low',
      data: { birdCount: 12 },
      staffIds: [ranger.id],
    })
  })

  test('returns 404 for an unknown observation', async () => {
    await expectApiError(service.get(ranger, randomUUID()), 404)
  })

  test("returns 403 for someone else's observation", async () => {
    const { observation } = await service.create(otherRanger, complete())

    await expectApiError(service.get(ranger, observation.id), 403)
  })
})
