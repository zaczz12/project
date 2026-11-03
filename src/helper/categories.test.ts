// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { saveCategory, type DeviceCategory } from './categories'
import { offlineDb } from './offlineDb'
import { apiRequest, ApiError } from './api'

vi.mock('./offlineDb', () => ({ deviceStorageAvailable: true, offlineDb: {
  categories: { put: vi.fn(), delete: vi.fn() },
  reference: { get: vi.fn(), put: vi.fn() },
} }))
vi.mock('./api', async (original) => ({ ...await original<typeof import('./api')>(), apiRequest: vi.fn() }))
const category: DeviceCategory = { id: 'category', categoryVersionId: 'version', name: 'Water check', description: null, isBuiltIn: false, version: 1, fields: [] }
beforeEach(() => { vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(true) })
afterEach(() => { vi.restoreAllMocks(); vi.clearAllMocks() })
test('offline creation persists a pending schema without contacting the server', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  expect(await saveCategory(category)).toMatchObject({ ...category, pending: true })
  expect(offlineDb.categories.put).toHaveBeenCalledWith({ ...category, pending: true })
  expect(apiRequest).not.toHaveBeenCalled()
})
test('losing the network keeps the pending schema for later upload', async () => {
  vi.mocked(apiRequest).mockRejectedValueOnce(new TypeError('Failed to fetch'))
  expect(await saveCategory(category)).toMatchObject({ pending: true })
  expect(offlineDb.categories.delete).not.toHaveBeenCalled()
})
test('a server duplicate error is shown and the rejected schema is removed from the queue', async () => {
  vi.mocked(apiRequest).mockRejectedValueOnce(new ApiError('A category with this name already exists.', 409))
  await expect(saveCategory(category)).rejects.toThrow('already exists')
  expect(offlineDb.categories.delete).toHaveBeenCalledWith(category.categoryVersionId)
})
