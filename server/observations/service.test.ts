import { randomUUID } from 'node:crypto'
import { beforeEach, describe, expect, test } from 'vitest'
import { ApiError, type ErrorCode } from '../errors.js'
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

async function expectApiError(promise: Promise<unknown>, status: number, code?: ErrorCode) {
  const err = await promise.catch((e: unknown) => e)
  expect(err).toBeInstanceOf(ApiError)
  expect((err as ApiError).status).toBe(status)
  if (code) expect((err as ApiError).code).toBe(code)
  return err as ApiError
}

describe('legacy embedded photo compatibility', () => {
  const image = 'data:image/jpeg;base64,old-photo'
  async function legacy(data: Record<string, unknown>) {
    return repo.insert({ ...draft({ data }), createdBy: ranger.id, updatedBy: ranger.id })
  }
  test('allows editing other fields while preserving an old photo', async () => {
    const saved = await legacy({ photo: image, description: 'Before' })
    const edited = await service.update(ranger, saved.id, { data: { photo: image, description: 'After' }, notes: 'Updated notes' })
    expect(edited.data).toEqual({ photo: image, description: 'After' })
    expect(edited.notes).toBe('Updated notes')
  })
  test('allows removing an old photo', async () => {
    const saved = await legacy({ photo: image })
    expect((await service.update(ranger, saved.id, { data: {} })).data).toEqual({})
  })
  test('rejects new, changed, or copied embedded photos', async () => {
    const saved = await legacy({ photo: image })
    for (const data of [{ photo: image + 'changed' }, { photo: image, another: image }, { birds: [{ photo: image }] }]) {
      await expectApiError(service.update(ranger, saved.id, { data }), 400, 'invalid_request')
    }
  })
  test('preserves bird photos when stable rows are reordered', async () => {
    const birds = [{ _id: 'a', photo: image }, { _id: 'b', count: 2 }]
    const saved = await legacy({ birds })
    const edited = await service.update(ranger, saved.id, { data: { birds: [...birds].reverse() } })
    expect(edited.data.birds).toEqual([...birds].reverse())
  })
  test('allows adding stable row IDs to old bird rows without IDs', async () => {
    const saved = await legacy({ birds: [{ photo: image }] })
    const data = { birds: [{ _id: 'new-row-id', photo: image, count: 3 }] }
    expect((await service.update(ranger, saved.id, { data })).data).toEqual(data)
  })
})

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
      'missing_required_fields',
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

    const err = await expectApiError(service.create(ranger, complete({ staffIds: [ranger.id, stranger] })), 400, 'unknown_staff')

    expect(err.details).toEqual({ staffIds: [stranger] })
  })

  test('rejects an unknown site', async () => {
    await expectApiError(service.create(ranger, complete({ siteId: randomUUID() })), 400, 'unknown_site')
  })

  test('rejects a category version from another category', async () => {
    await expectApiError(service.create(ranger, complete({ categoryVersionId: randomUUID() })), 400, 'unknown_category')
  })

  test('rejects a category without a version', async () => {
    await expectApiError(service.create(ranger, draft({ categoryId })), 400, 'invalid_category')
  })

  test('checks references on drafts too', async () => {
    await expectApiError(service.create(ranger, draft({ siteId: randomUUID() })), 400, 'unknown_site')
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

    await expectApiError(service.create(ranger, input), 409, 'duplicate_id')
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
    await expectApiError(service.get(ranger, randomUUID()), 404, 'not_found')
  })

  test("returns 403 for someone else's observation", async () => {
    const { observation } = await service.create(otherRanger, complete())

    await expectApiError(service.get(ranger, observation.id), 403, 'not_permitted')
  })
})

describe('ObservationService.update', () => {
  test('changes only the fields sent', async () => {
    const input = complete({ notes: 'First count' })
    await service.create(ranger, input)

    const updated = await service.update(ranger, input.id, { notes: 'Recounted: 14 egrets' })

    expect(updated).toMatchObject({ notes: 'Recounted: 14 egrets', siteId, staffIds: [ranger.id] })
    expect((await service.get(ranger, input.id)).notes).toBe('Recounted: 14 egrets')
  })

  test('increases the version and records who edited it', async () => {
    const input = complete()
    await service.create(ranger, input)
    const editedAt = new Date('2026-10-09T10:00:00Z')

    const updated = await service.update(ranger, input.id, { notes: 'Edited', updatedAt: editedAt })

    expect(updated.version).toBe(2)
    expect(updated.updatedBy).toBe(ranger.id)
    expect(updated.updatedAt).toEqual(editedAt)
  })

  test('completes a draft', async () => {
    const input = draft({ notes: 'Started at the lagoon' })
    await service.create(ranger, input)

    const updated = await service.update(ranger, input.id, {
      status: 'complete',
      categoryId,
      categoryVersionId,
      observedAt: new Date(),
      siteId,
      staffIds: [ranger.id],
    })

    expect(updated.status).toBe('complete')
    expect(updated.notes).toBe('Started at the lagoon')
  })

  test('will not complete a draft that is missing fields', async () => {
    const input = draft()
    await service.create(ranger, input)

    const err = await expectApiError(service.update(ranger, input.id, { status: 'complete', siteId }), 400, 'missing_required_fields')

    expect(err.details).toEqual({ missing: ['categoryId', 'observedAt', 'staffIds'] })
  })

  test('will not remove a required field from a complete observation', async () => {
    const input = complete()
    await service.create(ranger, input)

    await expectApiError(service.update(ranger, input.id, { siteId: null }), 400, 'missing_required_fields')
  })

  test('will not turn a complete observation back into a draft', async () => {
    const input = complete()
    await service.create(ranger, input)

    await expectApiError(service.update(ranger, input.id, { status: 'draft' }), 400, 'complete_to_draft')
  })

  test('replaces the staff present', async () => {
    const input = complete()
    await service.create(ranger, input)

    const updated = await service.update(ranger, input.id, { staffIds: [otherRanger.id, otherRanger.id] })

    expect(updated.staffIds).toEqual([otherRanger.id])
  })

  test('checks a changed site exists', async () => {
    const input = complete()
    await service.create(ranger, input)

    await expectApiError(service.update(ranger, input.id, { siteId: randomUUID() }), 400, 'unknown_site')
  })

  test('still allows edits after the site is archived', async () => {
    const input = complete()
    await service.create(ranger, input)
    repo.siteIds.delete(siteId)

    const updated = await service.update(ranger, input.id, { notes: 'Fixed a typo' })

    expect(updated.notes).toBe('Fixed a typo')
  })

  test("returns 403 for someone else's observation", async () => {
    const input = complete()
    await service.create(otherRanger, input)

    await expectApiError(service.update(ranger, input.id, { notes: 'Not mine' }), 403)
  })

  test('returns 404 for an unknown observation', async () => {
    await expectApiError(service.update(ranger, randomUUID(), { notes: 'Missing' }), 404)
  })
})

describe('ObservationService.delete', () => {
  test('soft deletes the observation', async () => {
    const input = complete()
    await service.create(ranger, input)

    await service.delete(ranger, input.id)

    const stored = repo.observations.get(input.id)
    expect(stored?.deletedAt).toBeInstanceOf(Date)
    expect(stored?.version).toBe(2)
  })

  test('a deleted observation can no longer be seen or edited', async () => {
    const input = complete()
    await service.create(ranger, input)

    await service.delete(ranger, input.id)

    expect(await service.list(ranger)).toEqual([])
    await expectApiError(service.get(ranger, input.id), 404)
    await expectApiError(service.update(ranger, input.id, { notes: 'Too late' }), 404)
  })

  test('drafts can be deleted', async () => {
    const input = draft()
    await service.create(ranger, input)

    await service.delete(ranger, input.id)

    expect(await service.list(ranger)).toEqual([])
  })

  test("returns 403 for someone else's observation", async () => {
    const input = complete()
    await service.create(otherRanger, input)

    await expectApiError(service.delete(ranger, input.id), 403)
    expect(repo.observations.get(input.id)?.deletedAt).toBeNull()
  })

  test('returns 404 when already deleted', async () => {
    const input = complete()
    await service.create(ranger, input)
    await service.delete(ranger, input.id)

    await expectApiError(service.delete(ranger, input.id), 404)
  })
})

describe('supervisors and administrators (W18DAPPLE-3)', () => {
  const supervisor = { id: randomUUID(), role: 'supervisor' as const }
  const admin = { id: randomUUID(), role: 'administrator' as const }

  test("see everyone's observations, while rangers only see their own", async () => {
    await service.create(ranger, complete())
    await service.create(otherRanger, draft())

    expect(await service.list(supervisor)).toHaveLength(2)
    expect(await service.list(admin)).toHaveLength(2)
    expect(await service.list(ranger)).toHaveLength(1)
  })

  test("can view and edit someone else's observation", async () => {
    const input = complete()
    await service.create(ranger, input)

    expect((await service.get(supervisor, input.id)).id).toBe(input.id)
    const updated = await service.update(supervisor, input.id, { notes: 'Checked by supervisor' })
    expect(updated).toMatchObject({ notes: 'Checked by supervisor', updatedBy: supervisor.id })
  })

  test("can delete someone else's observation", async () => {
    const input = complete()
    await service.create(ranger, input)

    await service.delete(admin, input.id)

    expect(repo.observations.get(input.id)?.deletedAt).not.toBeNull()
  })
})

describe('history', () => {
  test('records the first version when an observation is created', async () => {
    const input = complete()

    await service.create(ranger, input)

    const history = await repo.listHistory(input.id)
    expect(history).toHaveLength(1)
    expect(history[0]).toMatchObject({ version: 1, action: 'created', changedBy: ranger.id })
    expect(history[0].snapshot).toMatchObject({ id: input.id, status: 'complete' })
  })

  test('adds an entry for every edit, with the version it became', async () => {
    const input = complete({ notes: 'First count' })
    await service.create(ranger, input)

    await service.update(ranger, input.id, { notes: 'Second count' })
    await service.update(ranger, input.id, { notes: 'Third count' })

    const history = await repo.listHistory(input.id)
    expect(history.map((h) => [h.version, h.action])).toEqual([
      [1, 'created'],
      [2, 'updated'],
      [3, 'updated'],
    ])
    expect(history.map((h) => h.snapshot.notes)).toEqual(['First count', 'Second count', 'Third count'])
  })

  test('keeps the history when an observation is deleted', async () => {
    const input = complete()
    await service.create(ranger, input)

    await service.delete(ranger, input.id)

    const history = await repo.listHistory(input.id)
    expect(history.map((h) => h.action)).toEqual(['created', 'deleted'])
    expect(history[1].version).toBe(2)
  })

  test('does not add an entry when the same observation is uploaded again', async () => {
    const input = complete()
    await service.create(ranger, input)

    await service.create(ranger, input)

    expect(await repo.listHistory(input.id)).toHaveLength(1)
  })
})

describe('sync conflicts', () => {
  const morning = new Date('2026-10-09T09:00:00+11:00')
  const midday = new Date('2026-10-09T12:00:00+11:00')
  const evening = new Date('2026-10-09T18:00:00+11:00')

  // Version 1 is uploaded, then someone else edits it online (version 2)
  async function editedElsewhere(at: Date) {
    const input = complete({ notes: 'Original', observedAt: new Date('2026-10-09T08:00:00+11:00'), updatedAt: morning })
    await service.create(ranger, input)
    await service.update(ranger, input.id, { notes: 'Edited online', updatedAt: at })
    return input.id
  }

  test('saves normally when the device edited the latest version', async () => {
    const input = complete()
    await service.create(ranger, input)

    const updated = await service.update(ranger, input.id, { notes: 'No clash', baseVersion: 1 })

    expect(updated.version).toBe(2)
    expect(updated.conflict).toBeUndefined()
    expect(repo.reviewFlags).toEqual([])
  })

  test('keeps the device edit when it was made later', async () => {
    const id = await editedElsewhere(midday)

    const updated = await service.update(ranger, id, { notes: 'Edited offline', updatedAt: evening, baseVersion: 1 })

    expect(updated).toMatchObject({ notes: 'Edited offline', version: 3 })
    expect(updated.conflict?.kept).toBe('yours')
  })

  test('keeps the other edit when the device edit is older', async () => {
    const id = await editedElsewhere(evening)

    const updated = await service.update(ranger, id, { notes: 'Edited offline', updatedAt: midday, baseVersion: 1 })

    expect(updated).toMatchObject({ notes: 'Edited online', version: 2 })
    expect(updated.conflict?.kept).toBe('theirs')
    expect((await service.get(ranger, id)).notes).toBe('Edited online')
  })

  test('keeps the version that lost in the history', async () => {
    const id = await editedElsewhere(evening)

    await service.update(ranger, id, { notes: 'Edited offline', updatedAt: midday, baseVersion: 1 })

    const history = await repo.listHistory(id)
    expect(history.map((h) => [h.version, h.action, h.snapshot.notes])).toEqual([
      [1, 'created', 'Original'],
      [2, 'updated', 'Edited online'],
      [1, 'conflict_copy', 'Edited offline'],
    ])
  })

  test('flags the conflict for a supervisor with the version that was not kept', async () => {
    const id = await editedElsewhere(midday)

    const updated = await service.update(ranger, id, { notes: 'Edited offline', updatedAt: evening, baseVersion: 1 })

    expect(repo.reviewFlags).toHaveLength(1)
    const [flag] = repo.reviewFlags
    expect(flag).toMatchObject({ id: updated.conflict?.reviewFlagId, observationId: id, reason: 'sync_conflict' })
    const replaced = repo.history.find((h) => h.id === flag.historyId)
    expect(replaced).toMatchObject({ version: 2, snapshot: { notes: 'Edited online' } })
  })

  test('names the observation in the conflict message', async () => {
    repo.names.set(categoryId, 'Bird Survey')
    repo.names.set(siteId, 'Bird Survey Site 1')
    const id = await editedElsewhere(evening)

    const updated = await service.update(ranger, id, { notes: 'Edited offline', updatedAt: midday, baseVersion: 1 })

    expect(updated.conflict?.message).toMatch(/^The Bird Survey observation at Bird Survey Site 1 on 9 Oct 2026 /)
  })

  test('rejects a version newer than the saved one', async () => {
    const input = complete()
    await service.create(ranger, input)

    await expectApiError(service.update(ranger, input.id, { notes: 'From the future', baseVersion: 5 }), 400, 'invalid_request')
  })

  test('returns 409 when someone else saves while the edit is being saved', async () => {
    const input = complete()
    await service.create(ranger, input)
    // Another upload is saved between reading the observation and writing the edit
    const findById = repo.findById.bind(repo)
    repo.findById = async (id) => {
      const found = await findById(id)
      await repo.update(id, { notes: 'Saved first', updatedBy: otherRanger.id, updatedAt: new Date() })
      repo.findById = findById
      return found
    }

    await expectApiError(service.update(ranger, input.id, { notes: 'Saved second', baseVersion: 1 }), 409, 'version_changed')
    expect((await service.get(ranger, input.id)).notes).toBe('Saved first')
  })
})

describe('possible duplicates', () => {
  const nineAm = new Date('2026-10-09T09:00:00+11:00')
  const otherCategoryId = randomUUID()
  const otherVersionId = randomUUID()

  beforeEach(() => {
    repo.categoryVersions.set(otherCategoryId, [otherVersionId])
  })

  function flags() {
    return repo.reviewFlags.filter((f) => f.reason === 'possible_duplicate')
  }

  test('flags a second observation with the same category, site, day and observer', async () => {
    const first = await service.create(ranger, complete({ observedAt: nineAm }))

    const second = await service.create(ranger, complete({ observedAt: new Date('2026-10-09T15:30:00+11:00') }))

    expect(flags()).toEqual([
      expect.objectContaining({ observationId: second.observation.id, duplicateOfId: first.observation.id, resolvedAt: null }),
    ])
  })

  test('keeps both observations', async () => {
    await service.create(ranger, complete({ observedAt: nineAm }))
    await service.create(ranger, complete({ observedAt: nineAm }))

    expect(await service.list(ranger)).toHaveLength(2)
  })

  test('matches a typed location name ignoring case', async () => {
    await service.create(ranger, complete({ observedAt: nineAm, siteId: null, locationName: 'Namoi bridge' }))

    await service.create(ranger, complete({ observedAt: nineAm, siteId: null, locationName: ' namoi Bridge ' }))

    expect(flags()).toHaveLength(1)
  })

  test('uses the Walgett day, not the UTC day', async () => {
    // 10am on 10 Oct in Walgett is still 9 Oct in UTC
    await service.create(ranger, complete({ observedAt: new Date('2026-10-09T23:30:00Z') }))

    await service.create(ranger, complete({ observedAt: new Date('2026-10-09T01:00:00Z') }))

    expect(flags()).toEqual([])
  })

  test.each([
    ['a different day', { observedAt: new Date('2026-10-10T09:00:00+11:00') }],
    ['a different site', { siteId: null, locationName: 'Somewhere else' }],
    ['a different category', { categoryId: otherCategoryId, categoryVersionId: otherVersionId }],
    ['a draft', { status: 'draft' as const }],
  ])('does not flag %s', async (_name, overrides) => {
    await service.create(ranger, complete({ observedAt: nineAm }))

    await service.create(ranger, complete({ observedAt: nineAm, ...overrides }))

    expect(flags()).toEqual([])
  })

  test("does not flag another observer's record", async () => {
    await service.create(otherRanger, complete({ observedAt: nineAm }))

    await service.create(ranger, complete({ observedAt: nineAm }))

    expect(flags()).toEqual([])
  })

  test('ignores deleted observations', async () => {
    const first = await service.create(ranger, complete({ observedAt: nineAm }))
    await service.delete(ranger, first.observation.id)

    await service.create(ranger, complete({ observedAt: nineAm }))

    expect(flags()).toEqual([])
  })

  test('flags a draft when it is completed', async () => {
    await service.create(ranger, complete({ observedAt: nineAm }))
    const input = draft()
    await service.create(ranger, input)

    await service.update(ranger, input.id, {
      status: 'complete',
      categoryId,
      categoryVersionId,
      observedAt: nineAm,
      siteId,
      staffIds: [ranger.id],
    })

    expect(flags()).toHaveLength(1)
    expect(flags()[0].observationId).toBe(input.id)
  })

  test('does not flag the same pair again on later edits', async () => {
    await service.create(ranger, complete({ observedAt: nineAm }))
    const second = await service.create(ranger, complete({ observedAt: nineAm }))

    await service.update(ranger, second.observation.id, { observedAt: new Date('2026-10-09T10:00:00+11:00') })
    await service.update(ranger, second.observation.id, { notes: 'Edited' })

    expect(flags()).toHaveLength(1)
  })
})
