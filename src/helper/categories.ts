import type { ActivityCategory } from '../types/observation'
import { apiRequest, isNetworkError } from './api'
import { offlineDb, deviceStorageAvailable } from './offlineDb'

export type DeviceCategory = ActivityCategory & { isArchived?: boolean; pending?: boolean; baseVersion?: number; lastError?: string }

export async function deviceCategories(): Promise<DeviceCategory[]> {
  return deviceStorageAvailable ? offlineDb.categories.toArray() : []
}

export async function saveCategory(category: DeviceCategory): Promise<DeviceCategory> {
  const pending = { ...category, pending: true }
  // Persist before attempting the network so a lost connection cannot lose the schema.
  if (deviceStorageAvailable) await offlineDb.categories.put(pending)
  if (!navigator.onLine) {
    if (!deviceStorageAvailable) throw new Error('Device storage is unavailable. Connect to the internet to save.')
    return pending
  }
  try {
    const saved = await apiRequest<DeviceCategory>('/category-definitions', { method: 'POST', body: JSON.stringify(category) })
    if (deviceStorageAvailable) await storeUploadedCategory(saved)
    return saved
  } catch (error) {
    if (isNetworkError(error) && deviceStorageAvailable) return pending
    if (deviceStorageAvailable) await offlineDb.categories.delete(category.categoryVersionId)
    throw error
  }
}

export async function storeUploadedCategory(saved: DeviceCategory) {
  await offlineDb.categories.put({ ...saved, pending: false, lastError: undefined })
  const cached = await offlineDb.reference.get('categories')
  const items = (cached?.items as DeviceCategory[] ?? []).filter((item) => item.id !== saved.id)
  if (!saved.isArchived) items.push(saved)
  await offlineDb.reference.put({ key: 'categories', items, savedAt: new Date().toISOString() })
}

export async function categoryVersion(versionId: string): Promise<ActivityCategory> {
  const local = deviceStorageAvailable ? await offlineDb.categories.get(versionId) : undefined
  if (local) return local
  const saved = await apiRequest<ActivityCategory>(`/category-definitions/${encodeURIComponent(versionId)}`)
  if (deviceStorageAvailable) await offlineDb.categories.put(saved)
  return saved
}
