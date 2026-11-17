// Must come first so IndexedDB exists when offlineDb is created
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from './api'
import { offlineDb, type offlineObservation } from './offlineDb'
import { storeServerCopies, syncNow } from './sync'
import { createObservation, deleteObservation, getObservations, getSpecies, updateObservation } from './observationsApi'
import type { Observation } from '../types/observation'

vi.mock('./observationsApi', () => ({
  createObservation: vi.fn(),
  updateObservation: vi.fn(),
  deleteObservation: vi.fn(),
  getObservations: vi.fn(),
  getSpecies: vi.fn(),
  createSpecies: vi.fn(),
}))

const user = { id: 'ranger-1' }

function record(overrides: Partial<offlineObservation> = {}): offlineObservation {
  return {
    id: 'obs-1',
    status: 'complete',
    categoryId: null,
    categoryVersionId: null,
    observedAt: '2026-11-01T09:00:00.000Z',
    siteId: null,
    locationName: null,
    locationSource: null,
    notes: null,
    staffIds: [],
    data: {},
    createdBy: user.id,
    updatedBy: user.id,
    createdAt: '2026-11-01T09:00:00.000Z',
    updatedAt: '2026-11-01T09:00:00.000Z',
    version: 1,
    syncStatus: 'pending',
    ...overrides,
  }
}

// What the server sends back after saving a record
const serverCopy = (obs: offlineObservation, extra: Partial<Observation> = {}): Observation => {
  const saved: Partial<offlineObservation> = { ...obs }
  for (const key of ['syncStatus', 'baseVersion', 'deleted', 'lastError'] as const) delete saved[key]
  return { ...saved, version: 2, ...extra } as Observation
}

beforeEach(async () => {
  vi.resetAllMocks()
  await offlineDb.observations.clear()
  vi.mocked(getObservations).mockResolvedValue([])
  vi.mocked(getSpecies).mockResolvedValue([])
})

describe('syncNow', () => {
  it('uploads a record made offline and marks it synced', async () => {
    const obs = record()
    await offlineDb.observations.add(obs)
    vi.mocked(createObservation).mockResolvedValue(serverCopy(obs, { version: 1 }))
    vi.mocked(updateObservation).mockResolvedValue(serverCopy(obs, { version: 2 }))
    // The sync ends by refreshing the device copy from the server's list
    vi.mocked(getObservations).mockResolvedValue([serverCopy(obs)])

    const result = await syncNow(user)

    expect(result).toMatchObject({ synced: 1, failed: 0, offline: false })
    expect(createObservation).toHaveBeenCalledWith(expect.objectContaining({ id: 'obs-1' }))
    expect(await offlineDb.observations.get('obs-1')).toMatchObject({ syncStatus: 'synced', baseVersion: 2 })
  })

  it('keeps the record when offline and uploads it on the next sync (retry)', async () => {
    const obs = record()
    await offlineDb.observations.add(obs)
    vi.mocked(createObservation).mockRejectedValueOnce(new TypeError('Failed to fetch'))

    expect(await syncNow(user)).toMatchObject({ offline: true, synced: 0 })
    expect((await offlineDb.observations.get('obs-1'))?.syncStatus).toBe('pending')

    vi.mocked(createObservation).mockResolvedValue(serverCopy(obs, { version: 1 }))
    vi.mocked(updateObservation).mockResolvedValue(serverCopy(obs, { version: 2 }))
    expect(await syncNow(user)).toMatchObject({ synced: 1, offline: false })
  })

  it('marks a record failed when the server rejects it', async () => {
    await offlineDb.observations.add(record())
    vi.mocked(createObservation).mockRejectedValue(new ApiError('Site not found', 400))

    expect(await syncNow(user)).toMatchObject({ failed: 1, synced: 0 })
    expect(await offlineDb.observations.get('obs-1')).toMatchObject({ syncStatus: 'failed', lastError: 'Site not found' })
  })

  it('reports a conflict when the server kept another edit', async () => {
    const obs = record({ baseVersion: 1 })
    await offlineDb.observations.add(obs)
    const conflict = { kept: 'theirs' as const, reviewFlagId: 'flag-1', message: 'Another ranger edited this record' }
    vi.mocked(updateObservation).mockResolvedValue(serverCopy(obs, { conflict }))

    expect((await syncNow(user)).conflicts).toEqual([conflict.message])
  })

  it('deletes an uploaded record on the server, and ignores one already gone', async () => {
    await offlineDb.observations.bulkAdd([
      record({ id: 'uploaded', deleted: true, baseVersion: 1 }),
      record({ id: 'already-gone', deleted: true, baseVersion: 1 }),
    ])
    vi.mocked(deleteObservation).mockImplementation(async (id: string) => {
      if (id === 'already-gone') throw new ApiError('Not found', 404)
    })

    expect(await syncNow(user)).toMatchObject({ synced: 2, failed: 0 })
    expect(await offlineDb.observations.count()).toBe(0)
  })

  it('never calls the server for a record deleted before it was uploaded', async () => {
    await offlineDb.observations.add(record({ deleted: true }))

    await syncNow(user)

    expect(deleteObservation).not.toHaveBeenCalled()
    expect(await offlineDb.observations.count()).toBe(0)
  })
})

describe('storeServerCopies', () => {
  it('drops records deleted elsewhere but keeps unsent edits', async () => {
    await offlineDb.observations.bulkAdd([
      record({ id: 'deleted-elsewhere', syncStatus: 'synced', baseVersion: 1 }),
      record({ id: 'unsent', syncStatus: 'pending' }),
    ])

    await storeServerCopies(user, [])

    expect((await offlineDb.observations.toArray()).map((obs) => obs.id)).toEqual(['unsent'])
  })
})
