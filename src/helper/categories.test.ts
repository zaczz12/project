// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { categoryVersion, saveCategory, type DeviceCategory } from './categories'
import { offlineDb } from './offlineDb'
import { apiRequest, ApiError } from './api'

vi.mock('./offlineDb', () => ({ deviceStorageAvailable: true, offlineDb: {
  categories: { put: vi.fn(), delete: vi.fn(), get: vi.fn() },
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
test('a saved category is kept on the device and replaces the cached copy of the same category', async () => {
  const saved = { ...category, version: 2 }
  vi.mocked(apiRequest).mockResolvedValueOnce(saved)
  vi.mocked(offlineDb.reference.get).mockResolvedValueOnce({ key: 'categories', savedAt: '', items: [{ id: 'category', version: 1 }, { id: 'other' }] })

  expect(await saveCategory(category)).toEqual(saved)
  expect(offlineDb.categories.put).toHaveBeenLastCalledWith({ ...saved, pending: false, lastError: undefined })
  expect(offlineDb.reference.put).toHaveBeenCalledWith(expect.objectContaining({ key: 'categories', items: [{ id: 'other' }, saved] }))
})
test('a category version comes from the device when it is there, and is fetched and kept when it is not', async () => {
  vi.mocked(offlineDb.categories.get).mockResolvedValueOnce(category)
  expect(await categoryVersion('version')).toBe(category)
  expect(apiRequest).not.toHaveBeenCalled()

  vi.mocked(offlineDb.categories.get).mockResolvedValueOnce(undefined)
  vi.mocked(apiRequest).mockResolvedValueOnce(category)
  expect(await categoryVersion('a b')).toBe(category)
  expect(apiRequest).toHaveBeenCalledWith('/category-definitions/a%20b')
  expect(offlineDb.categories.put).toHaveBeenCalledWith(category)
})
