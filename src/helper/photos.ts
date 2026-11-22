import { MAX_PHOTO_BYTES, MAX_PHOTO_DIMENSION } from '../../shared/photos'
import { apiRequest, isNetworkError } from './api'
import { deviceStorageAvailable, offlineDb } from './offlineDb'

export type DevicePhoto = { id: string; observationId: string; ownerId: string; fieldKey: string | null; blob: Blob; pending: boolean; deleted?: boolean }

export async function compressPhoto(file: File): Promise<Blob> {
  const image = await createImageBitmap(file).catch(() => { throw new Error('This photo could not be read. Choose a supported image such as JPEG or PNG.') })
  try {
    const canvas = document.createElement('canvas')
    let scale = Math.min(1, MAX_PHOTO_DIMENSION / Math.max(image.width, image.height))

    for (let attempt = 0; attempt < 10; attempt++) {
      canvas.width = Math.max(1, Math.round(image.width * scale))
      canvas.height = Math.max(1, Math.round(image.height * scale))
      const context = canvas.getContext('2d')

      if (!context) {
        throw new Error('Photo compression is unavailable on this device.')
      }

      context.fillStyle = '#fff'
      context.fillRect(0, 0, canvas.width, canvas.height)
      context.drawImage(image, 0, 0, canvas.width, canvas.height)
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => value ? resolve(value) : reject(new Error('Photo compression failed.')), 'image/jpeg', 0.8))
      
      if (blob.size <= MAX_PHOTO_BYTES) {
        return blob
      }
      
      scale *= 0.75
    }

    throw new Error('This photo cannot be compressed enough. Choose another image.')
  } finally { image.close() }
}

async function savePhoto(file: File, observationId: string, ownerId: string, fieldKey: string | null) {
  const photo: DevicePhoto = { id: crypto.randomUUID(), observationId, ownerId, fieldKey, blob: await compressPhoto(file), pending: true }
  try { await offlineDb.photos.put(photo) } catch (error) {
    if (error && typeof error === 'object' && 'name' in error && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED')) {
      throw new Error('Device storage is full. Free some space and try attaching the photo again.', { cause: error })
    }
    throw new Error('The photo could not be saved on this device. Check that device storage is available.', { cause: error })
  }
  return photo
}

export async function uploadPhotos(observationId: string, ownerId: string) {
  if (!deviceStorageAvailable) return

  const photos = await offlineDb.photos.where('observationId').equals(observationId).toArray()
  let rejected: unknown

  // Upload pending photos one by one. Failing an upload will still allow others to be uploaded
  for (const photo of photos.filter((item) => item.pending && item.ownerId === ownerId)) {
    try {
      if (photo.deleted) {
        await apiRequest(`/observations/${observationId}/photos/${photo.id}`, { method: 'DELETE' })
        await offlineDb.photos.delete(photo.id)
        continue
      }
      await apiRequest(`/observations/${observationId}/photos/${photo.id}${photo.fieldKey ? `?fieldKey=${encodeURIComponent(photo.fieldKey)}` : ''}`, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: photo.blob })
      await offlineDb.photos.update(photo.id, (current) => { if (!current.deleted) current.pending = false })
    } catch (error) {
      if (isNetworkError(error)) throw error
      // One photo the server won't take should not hold up the rest
      rejected ??= error
    }
  }
  if (rejected) throw rejected
}

export async function discardPhotos(observationId: string, ownerId: string) {
  await offlineDb.photos.where('observationId').equals(observationId).filter((photo) => photo.ownerId === ownerId).delete()
}

// Observations open in the editor. A new one is not on the server until it is saved,
// so sync leaves its photos alone until the editor is closed.
const openInEditor = new Set<string>()
export function editingObservation(observationId: string) {
  openInEditor.add(observationId)
  return () => { openInEditor.delete(observationId) }
}
export const isBeingEdited = (observationId: string) => openInEditor.has(observationId)

export async function removePhoto(observationId: string, photoId: string, ownerId: string, persisted: boolean) {
  if (!deviceStorageAvailable) {
    await apiRequest(`/observations/${observationId}/photos/${photoId}`, { method: 'DELETE' })
    return false
  }

  const local = await offlineDb.photos.get(photoId)
  await offlineDb.photos.put({ ...local, id: photoId, observationId, ownerId, fieldKey: local?.fieldKey ?? null, blob: new Blob(), pending: true, deleted: true })
  if (!persisted || !navigator.onLine) {
    return true
  }

  try {
    await apiRequest(`/observations/${observationId}/photos/${photoId}`, { method: 'DELETE' })
    await offlineDb.photos.delete(photoId)
    return false
  } catch (error) {
    if (isNetworkError(error)) {
      return true
    }
    // A permissions error must leave the photo visible.
    if (local) {
      await offlineDb.photos.put(local)
    } else {
      await offlineDb.photos.delete(photoId)
    }
    throw error
  }
}

const pendingAttachments = new Map<string, Set<Promise<DevicePhoto>>>()
export function attachPhoto(file: File, observationId: string, ownerId: string, fieldKey: string | null) {
  const task = savePhoto(file, observationId, ownerId, fieldKey)
  const pending = pendingAttachments.get(observationId) ?? new Set<Promise<DevicePhoto>>()
  pending.add(task)
  pendingAttachments.set(observationId, pending)
  const clear = () => { pending.delete(task); if (!pending.size) pendingAttachments.delete(observationId) }
  void task.then(clear, clear)
  return task
}
export async function waitForPhotoAttachments(observationId: string) {
  while (pendingAttachments.has(observationId)) await Promise.all(pendingAttachments.get(observationId)!)
}

export async function observationPhotoKeys(observationId: string, ownerId: string, persisted: boolean) {
  const local = deviceStorageAvailable ? await offlineDb.photos.where('observationId').equals(observationId).toArray() : []
  const removed = new Set(local.filter((photo) => photo.deleted).map((photo) => photo.id))
  const keys = new Set(local.filter((photo) => !photo.deleted && photo.ownerId === ownerId && photo.fieldKey).map((photo) => photo.fieldKey!))
  if (persisted && navigator.onLine) {
    const remote = await apiRequest<{ id: string; fieldKey: string | null }[]>(`/observations/${observationId}/photos`)
    for (const photo of remote) if (photo.fieldKey && !removed.has(photo.id)) keys.add(photo.fieldKey)
  }
  return keys
}
