import { discardPhotos, isBeingEdited, uploadPhotos } from './photos'
import { apiRequest, ApiError, errorMessage, isNetworkError, loginCheck } from './api'
import { createObservation, createSpecies, deleteObservation, getObservations, getSpecies, updateObservation } from './observationsApi'
import { categoryVersion, storeUploadedCategory, type DeviceCategory } from './categories'
import { deviceStorageAvailable, offlineDb, type offlineObservation } from './offlineDb'
import type { CreateObservationInput, FieldDefinition, Observation, SpeciesOption } from '../types/observation'

export type SyncResult = {
  synced: number
  failed: number
  conflicts: string[]
  needsLogin: boolean
  offline: boolean
}

// Fires 'change' when a sync uploaded or failed something, so pages can reload what they show
export const syncEvents = new EventTarget()

let running: Promise<SyncResult> | null = null

export type SyncUser = { id: string; role?: string }

// Supervisors and administrators can see and change everyone's observations (W18DAPPLE-3)
export const seesEveryone = (user?: SyncUser | null) =>
  user?.role === 'supervisor' || user?.role === 'administrator'

function changes(obs: offlineObservation): Omit<CreateObservationInput, 'id' | 'createdAt'> {
  return {
    status: obs.status,
    categoryId: obs.categoryId,
    categoryVersionId: obs.categoryVersionId,
    observedAt: obs.observedAt,
    staffIds: obs.staffIds,
    siteId: obs.siteId,
    locationName: obs.locationName,
    latitude: obs.latitude,
    longitude: obs.longitude,
    locationAccuracyM: obs.locationAccuracyM,
    locationSource: obs.locationSource,
    notes: obs.notes,
    data: obs.data,
    updatedAt: obs.updatedAt,
  }
}

const isLater = (a: string, b: string) => new Date(a).getTime() > new Date(b).getTime()

function deviceCopy(saved: Observation): offlineObservation {
  const copy: offlineObservation = { ...saved, syncStatus: 'synced', baseVersion: saved.version }
  delete copy.conflict
  return copy
}

// Keeps the server's copy on the device, unless the record was edited again while uploading
async function storeSynced(saved: Observation, sent: offlineObservation) {
  await offlineDb.transaction('rw', offlineDb.observations, async () => {
    const current = await offlineDb.observations.get(saved.id)
    if (current && (current.updatedAt !== sent.updatedAt || current.deleted)) {
      await offlineDb.observations.update(saved.id, { baseVersion: saved.version })
      return
    }
    await offlineDb.observations.put(deviceCopy(saved))
  })
}
export async function storeServerCopies(user: SyncUser, list: Observation[]) {
  if (!deviceStorageAvailable) return
  await offlineDb.transaction('rw', offlineDb.observations, async () => {
    const onDevice = seesEveryone(user)
      ? await offlineDb.observations.toArray()
      : await offlineDb.observations.where('createdBy').equals(user.id).toArray()
    const unsent = new Set(onDevice.filter((obs) => obs.syncStatus !== 'synced').map((obs) => obs.id))
    const onServer = new Set(list.map((obs) => obs.id))
    // Deleted on another device
    const removed = onDevice.filter((obs) => obs.syncStatus === 'synced' && !onServer.has(obs.id))
    await offlineDb.observations.bulkDelete(removed.map((obs) => obs.id))
    await offlineDb.observations.bulkPut(list.filter((obs) => !unsent.has(obs.id)).map(deviceCopy))
  })
}

// Species typed in offline are still names. Each one is matched to a species with that name
// (someone may have added it since) or added to the list, and replaced with its ID.
// Species added this way are marked for an administrator to review (W18DAPPLE-22).
async function speciesIds(fields: FieldDefinition[], data: Record<string, unknown>, known: SpeciesOption[]) {
  const next = { ...data }
  for (const field of fields) {
    const value = next[field.key]
    if (field.type === 'species' && typeof value === 'string' && value.trim() && !known.some((item) => item.id === value)) {
      const name = value.trim()
      let match = known.find((item) => item.commonName.toLowerCase() === name.toLowerCase())
      if (!match) {
        match = await createSpecies({ commonName: name, group: field.speciesGroup ?? 'other' })
        known.push(match)
      }
      next[field.key] = match.id
    } else if (field.type === 'group' && field.fields && value && typeof value === 'object') {
      if (Array.isArray(value)) {
        const items = []
        for (const item of value) {
          items.push(item && typeof item === 'object' ? await speciesIds(field.fields, item, known) : item)
        }
        next[field.key] = items
      } else {
        next[field.key] = await speciesIds(field.fields, value as Record<string, unknown>, known)
      }
    }
  }
  return next
}

// Returns the conflict message if the server had to choose between two edits
async function pushObservation(obs: offlineObservation): Promise<string | undefined> {
  if (obs.deleted) {
    if (obs.baseVersion !== undefined) {
      await deleteObservation(obs.id).catch((err) => {
        if (!(err instanceof ApiError && err.status === 404)) throw err
      })
    }
    await offlineDb.observations.delete(obs.id)
    return
  }

  let baseVersion = obs.baseVersion
  if (baseVersion === undefined) {
    const saved = await createObservation({ ...changes(obs), id: obs.id, createdAt: obs.createdAt })
    // Already uploaded once but the reply was lost, and edited on the device since
    if (!isLater(obs.updatedAt, saved.updatedAt)) {
      await storeSynced(saved, obs)
      return
    }
    baseVersion = saved.version
  }

  const saved = await updateObservation(obs.id, { ...changes(obs), baseVersion })
  await storeSynced(saved, obs)
  return saved.conflict?.message
}

// Categories go first, since observations made with a new category need it on the server
async function pushCategories(): Promise<Map<string, string>> {
  const failed = new Map<string, string>()
  const pending = (await offlineDb.categories.toArray())
    .filter((item) => item.pending)
    .sort((a, b) => a.version - b.version)

  for (const category of pending) {
    if (category.lastError) {
      failed.set(category.categoryVersionId, category.lastError)
      continue
    }
    try {
      const saved = await apiRequest<DeviceCategory>('/category-definitions', {
        method: 'POST',
        body: JSON.stringify({ ...category, pending: undefined, lastError: undefined }),
      })
      await storeUploadedCategory(saved)
    } catch (err) {
      if (loginCheck(err) || isNetworkError(err)) throw err
      const message = errorMessage(err)
      await offlineDb.categories.put({ ...category, lastError: message })
      failed.set(category.categoryVersionId, message)
    }
  }
  return failed
}

async function run(user: SyncUser): Promise<SyncResult> {
  const result: SyncResult = { synced: 0, failed: 0, conflicts: [], needsLogin: false, offline: false }

  try {
    const failedCategories = await pushCategories()

    const queue = (await offlineDb.observations.where('syncStatus').equals('pending').toArray())
      // Whoever made the change uploads it, which can be a supervisor editing someone else's record
      .filter((obs) => obs.updatedBy === user.id)
      .sort((a, b) => a.updatedAt.localeCompare(b.updatedAt))

    let known: SpeciesOption[] | null = null

    for (const obs of queue) {
      const categoryError = obs.categoryVersionId && failedCategories.get(obs.categoryVersionId)
      if (categoryError) {
        await offlineDb.observations.update(obs.id, {
          syncStatus: 'failed',
          lastError: `The activity category could not be uploaded. ${categoryError}`,
        })
        result.failed++
        continue
      }

      try {
        let upload = obs
        if (!obs.deleted && obs.categoryVersionId) {
          const category = await categoryVersion(obs.categoryVersionId)
          known ??= await getSpecies()
          upload = { ...obs, data: await speciesIds(category.fields, obs.data ?? {}, known) }
        }
        const conflict = await pushObservation(upload)
        result.synced++
        if (conflict) result.conflicts.push(conflict)
      } catch (err) {
        if (loginCheck(err) || isNetworkError(err)) throw err
        // Saved somewhere else at the same moment, so it is tried again next sync
        if (err instanceof ApiError && err.code === 'version_changed') continue
        await offlineDb.observations.update(obs.id, { syncStatus: 'failed', lastError: errorMessage(err) })
        result.failed++
      }
    }

    // Photos can remain pending after the observation itself was uploaded.
    const pendingPhotos = (await offlineDb.photos.toArray()).filter((photo) => photo.pending && photo.ownerId === user.id)
    for (const observationId of new Set(pendingPhotos.map((photo) => photo.observationId))) {
      const observation = await offlineDb.observations.get(observationId)
      if (observation?.deleted || (observation && observation.syncStatus !== 'synced')) continue
      if (isBeingEdited(observationId)) continue
      try { await uploadPhotos(observationId, user.id) } catch (err) {
        if (loginCheck(err) || !(err instanceof ApiError)) throw err
        // Photo storage is having trouble, but the rest of the sync can still finish
        if (err.status >= 500) break
        // The observation was deleted, or never saved in the first place
        if (err.code === 'not_found' && !observation) await discardPhotos(observationId, user.id)
        else result.failed++
      }
    }
    await storeServerCopies(user, await getObservations())
  } catch (err) {
    if (loginCheck(err)) result.needsLogin = true
    else if (isNetworkError(err)) result.offline = true
    else throw err
  }

  return result
}

// Uploads everything waiting on this device. Calls made while a sync is running share it.
export function syncNow(user: SyncUser): Promise<SyncResult> {
  if (!deviceStorageAvailable) {
    return Promise.resolve({ synced: 0, failed: 0, conflicts: [], needsLogin: false, offline: false })
  }
  if (running) return running

  // Web Locks stop two open tabs uploading the same records at once
  const locked = navigator.locks
    ? navigator.locks.request('observation-sync', () => run(user))
    : run(user)

  running = locked
    .then((result) => {
      if (result.synced || result.failed) syncEvents.dispatchEvent(new Event('change'))
      return result
    })
    .finally(() => { running = null })
  return running
}
