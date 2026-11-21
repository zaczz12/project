import { beforeEach, expect, test, vi } from 'vitest'
import { attachPhoto, compressPhoto, uploadPhotos, removePhoto } from './photos'
import { MAX_PHOTO_BYTES } from '../../shared/photos'
import { validateActivityFields } from './ObservationCheck'

const device = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), delete: vi.fn(), update: vi.fn(), toArray: vi.fn() }))
vi.mock('./offlineDb', () => ({ deviceStorageAvailable: true, offlineDb: { photos: { put: device.put, get: device.get, delete: device.delete, update: device.update, where: () => ({ equals: () => ({ toArray: device.toArray }) }) } } }))
vi.mock('./api', () => ({ apiRequest: vi.fn(), isNetworkError: (error: Error) => error.message === 'offline' }))
import { apiRequest } from './api'

beforeEach(() => {
  vi.clearAllMocks()
  device.put.mockResolvedValue(undefined)
  const context = { fillStyle: '', fillRect: vi.fn(), drawImage: vi.fn() }
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(context as unknown as CanvasRenderingContext2D)
  vi.spyOn(HTMLCanvasElement.prototype, 'toBlob').mockImplementation((callback) => callback(new Blob(['compressed'], { type: 'image/jpeg' })))
  vi.stubGlobal('createImageBitmap', vi.fn().mockResolvedValue({ width: 6000, height: 4000, close: vi.fn() }))
})
test('compresses before persisting an offline attachment separately from observation data', async () => {
  const photo = await attachPhoto(new File(['raw'], 'bird.png'), 'observation', 'ranger', 'birds.id.photo')
  expect(photo.blob.type).toBe('image/jpeg')
  expect(photo.blob.size).toBeLessThanOrEqual(MAX_PHOTO_BYTES)
  expect(photo).toMatchObject({ observationId: 'observation', ownerId: 'ranger', fieldKey: 'birds.id.photo', pending: true })
  expect(device.put).toHaveBeenCalledWith(photo)
  expect(apiRequest).not.toHaveBeenCalled()
})
test('shows an actionable device storage full message', async () => {
  device.put.mockRejectedValue(new DOMException('Full', 'QuotaExceededError'))
  await expect(attachPhoto(new File(['raw'], 'bird.png'), 'observation', 'ranger', null)).rejects.toThrow('Device storage is full')
})
test('reduces resolution again if the first compression exceeds the byte limit', async () => {
  const encoder = vi.spyOn(HTMLCanvasElement.prototype, 'toBlob')
  encoder.mockImplementationOnce((callback) => callback(new Blob([new Uint8Array(MAX_PHOTO_BYTES + 1)])))
  const result = await compressPhoto(new File(['raw'], 'bird.png'))
  expect(result.size).toBeLessThanOrEqual(MAX_PHOTO_BYTES)
  expect(encoder).toHaveBeenCalledTimes(2)
})
test('uploads only this user\'s pending photos, one request each', async () => {
  const blob = new Blob(['image'], { type: 'image/jpeg' })
  device.toArray.mockResolvedValue([{ id: 'a', ownerId: 'ranger', pending: true, blob }, { id: 'b', ownerId: 'other', pending: true, blob }])
  await uploadPhotos('observation', 'ranger')
  expect(apiRequest).toHaveBeenCalledTimes(1)
  expect(apiRequest).toHaveBeenCalledWith('/observations/observation/photos/a', expect.objectContaining({ method: 'PUT', body: blob }))
  expect(device.update).toHaveBeenCalledWith('a', expect.any(Function))
})
test('retains pending bytes when an upload fails', async () => {
  device.toArray.mockResolvedValue([{ id: 'a', ownerId: 'ranger', pending: true, blob: new Blob(['image']) }])
  vi.mocked(apiRequest).mockRejectedValueOnce(new Error('offline'))
  await expect(uploadPhotos('observation', 'ranger')).rejects.toThrow('offline')
  expect(device.update).not.toHaveBeenCalled()
})

test('required bird photo validation uses separate photo metadata and stable row IDs', () => {
  const fields = [{ key: 'birds', label: 'Birds', type: 'group' as const, fields: [{ key: 'photo', label: 'Bird photo', type: 'photo' as const, required: true }] }]
  const data = { birds: [{ _id: 'bird-id' }] }
  expect(validateActivityFields(fields, data)).toBe('Birds entry 1: Enter Bird photo.')
  expect(validateActivityFields(fields, data, new Set(['birds.bird-id.photo']))).toBeNull()
  expect(data).toEqual({ birds: [{ _id: 'bird-id' }] })
})

test('an unchanged legacy image satisfies a required photo field when editing', () => {
  expect(validateActivityFields([{ key: 'photo', label: 'Photo', type: 'photo', required: true }], { photo: 'data:image/jpeg;base64,old-photo' })).toBeNull()
})

test('queues an offline removal and releases the device image bytes', async () => {
  device.get.mockResolvedValue({ id: 'photo', blob: new Blob(['image']), pending: true })
  expect(await removePhoto('observation', 'photo', 'ranger', false)).toBe(true)
  expect(device.put).toHaveBeenCalledWith(expect.objectContaining({ id: 'photo', deleted: true, pending: true }))
  expect(device.put.mock.calls[0][0].blob.size).toBe(0)
  expect(apiRequest).not.toHaveBeenCalled()
})

test('sync sends a deletion instead of uploading a removed photo', async () => {
  device.toArray.mockResolvedValue([{ id: 'photo', ownerId: 'ranger', pending: true, deleted: true }])
  await uploadPhotos('observation', 'ranger')
  expect(apiRequest).toHaveBeenCalledWith('/observations/observation/photos/photo', { method: 'DELETE' })
  expect(device.delete).toHaveBeenCalledWith('photo')
})

test('a failed deletion remains queued for retry', async () => {
  device.toArray.mockResolvedValue([{ id: 'photo', ownerId: 'ranger', pending: true, deleted: true }])
  vi.mocked(apiRequest).mockRejectedValueOnce(new Error('offline'))
  await expect(uploadPhotos('observation', 'ranger')).rejects.toThrow('offline')
  expect(device.delete).not.toHaveBeenCalled()
})

test('finishing an in-flight upload does not clear a queued removal', async () => {
  device.toArray.mockResolvedValue([{ id: 'photo', ownerId: 'ranger', pending: true, blob: new Blob(['image']) }])
  await uploadPhotos('observation', 'ranger')
  const applyUpdate = device.update.mock.calls[0][1]
  const current = { deleted: true, pending: true }
  applyUpdate(current)
  expect(current.pending).toBe(true)
})
