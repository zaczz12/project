import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import type { CachedList, ReferenceKey } from './offlineDb'
import {
  createObservation, createSpecies, deleteObservation, getCategories, getObservation, getObservationHistory,
  getObservations, getSites, getSpecies, getStaff, updateObservation,
} from './observationsApi'

// In-memory stand-in for the IndexedDB table that holds the cached lists
const stored = new Map<ReferenceKey, CachedList>()

vi.mock('./offlineDb', () => ({
  deviceStorageAvailable: true,
  offlineDb: {
    categories: {
      toArray: vi.fn(async () => []),
      bulkPut: vi.fn(async () => {}),
    },
    reference: {
      put: vi.fn(async (row: CachedList) => {
        stored.set(row.key, row)
      }),
      get: vi.fn(async (key: ReferenceKey) => stored.get(key)),
    },
  },
}))

function respondWith(status: number, body: unknown) {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(JSON.stringify(body), { status })))
}

function noConnection() {
  vi.stubGlobal('fetch', vi.fn(async () => {
    throw new TypeError('Failed to fetch')
  }))
}

beforeEach(() => stored.clear())
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('form lists are kept on the device for offline use', () => {
  test('a successful load is returned and copied to the device', async () => {
    respondWith(200, [{ id: 'cat-1', name: 'Bird Survey' }])

    expect(await getCategories()).toEqual([{ id: 'cat-1', name: 'Bird Survey' }])
    expect(stored.get('categories')?.items).toEqual([{ id: 'cat-1', name: 'Bird Survey' }])
  })

  test('with no connection, the copy from the last online load is used', async () => {
    respondWith(200, [{ id: 'site-1', name: 'Bird Survey Site 1' }])
    await getSites()

    noConnection()

    expect(await getSites()).toEqual([{ id: 'site-1', name: 'Bird Survey Site 1' }])
  })

  test('a gateway error (server unreachable) also uses the copy', async () => {
    respondWith(200, [{ id: 'user-1', displayName: 'Test Ranger' }])
    await getStaff()

    respondWith(504, { message: 'Gateway timeout' })

    expect(await getStaff()).toEqual([{ id: 'user-1', displayName: 'Test Ranger' }])
  })

  test('a 500 (API up but the database unreachable, e.g. Wi-Fi off in local dev) uses the copy', async () => {
    respondWith(200, [{ id: 'cat-1', name: 'Bird Survey' }])
    await getCategories()

    respondWith(500, { error: 'internal_error', message: 'Something went wrong. Please try again.' })

    expect(await getCategories()).toEqual([{ id: 'cat-1', name: 'Bird Survey' }])
  })

  test('when the device reports it is offline, the copy is used without trying the server', async () => {
    respondWith(200, [{ id: 'cat-1', name: 'Bird Survey' }])
    await getCategories()
    noConnection()
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)

    expect(await getCategories()).toEqual([{ id: 'cat-1', name: 'Bird Survey' }])
    expect(fetch).not.toHaveBeenCalled()
  })

  test('with no connection and no copy yet, the error is passed on', async () => {
    noConnection()

    await expect(getCategories()).rejects.toThrow('Failed to fetch')
  })

  test('an answer from the server such as 401 is not hidden by the copy', async () => {
    respondWith(200, [{ id: 'cat-1', name: 'Bird Survey' }])
    await getCategories()

    respondWith(401, { message: 'Please log in again.' })

    await expect(getCategories()).rejects.toThrow('Please log in again.')
  })

  test('each list is kept separately', async () => {
    respondWith(200, [{ id: 'cat-1', name: 'Bird Survey' }])
    await getCategories()

    noConnection()

    await expect(getSites()).rejects.toThrow('Failed to fetch')
    expect(await getCategories()).toHaveLength(1)
  })
})

test('each call uses the right route and method', async () => {
  const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify([]), { status: 200 }))
  vi.stubGlobal('fetch', fetchMock)
  const body = {} as never

  await getSpecies()
  await getObservations('draft')
  await getObservation('a b')
  await createObservation(body)
  await createSpecies(body)
  await updateObservation('a b', body)
  await getObservationHistory('a b')
  await deleteObservation('a b')

  expect(fetchMock.mock.calls.map(([url, init]) => `${init.method ?? 'GET'} ${url}`)).toEqual([
    'GET /api/species',
    'GET /api/observations?status=draft',
    'GET /api/observations/a%20b',
    'POST /api/observations',
    'POST /api/species',
    'PATCH /api/observations/a%20b',
    'GET /api/observations/a%20b/history',
    'DELETE /api/observations/a%20b',
  ])
})
