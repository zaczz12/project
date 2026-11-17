import type { DevicePhoto } from './photos'
import Dexie, { type EntityTable } from 'dexie'
import type { Observation } from '../types/observation'
import type { DeviceCategory } from './categories'

export type SyncStatus = 'pending' | 'synced' | 'failed'

export type offlineObservation = Observation & {
  syncStatus: SyncStatus
  // Server version the device copy was edited from. Missing until the record has been uploaded
  baseVersion?: number
  deleted?: boolean
  lastError?: string
}

// The lists the observation form needs, copied to the device for offline use
export type ReferenceKey = 'categories' | 'sites' | 'staff' | 'species'

export type CachedList = {
  key: ReferenceKey
  items: unknown[]
  savedAt: string
}

class ObservationDatabase extends Dexie {
  photos!: EntityTable<DevicePhoto, 'id'>
  observations!: EntityTable<offlineObservation, 'id'>
  reference!: EntityTable<CachedList, 'key'>
  categories!: EntityTable<DeviceCategory, 'categoryVersionId'>

  constructor() {
    super('ObservationDatabase')

    this.version(1).stores({
      observations: 'id, syncStatus, observedAt',
    })

    // Version 2 adds the cached form lists. Existing observations are kept.
    this.version(2).stores({
      observations: 'id, syncStatus, observedAt',
      reference: 'key',
    })
    this.version(3).stores({
      observations: 'id, syncStatus, observedAt',
      reference: 'key',
      categories: 'categoryVersionId, id',
    })
    this.version(4).stores({
      observations: 'id, syncStatus, observedAt, createdBy',
      reference: 'key',
      categories: 'categoryVersionId, id',
    }).upgrade((tx) => tx.table('observations').toCollection().modify((obs) => {
      if (typeof obs.status === 'string') obs.status = obs.status.replace('unsynced ', '')
    }))
    // Brings back the categories table on devices that ran an earlier version 4 without it
    this.version(5).stores({
      observations: 'id, syncStatus, observedAt, createdBy',
      reference: 'key',
      categories: 'categoryVersionId, id',
    })
    this.version(6).stores({ observations: 'id, syncStatus, observedAt, createdBy', reference: 'key', categories: 'categoryVersionId, id', photos: 'id, observationId, ownerId' })
  }
}

export const offlineDb = new ObservationDatabase()

// False where the browser has no IndexedDB (e.g. the test environment or a browser that
// blocks storage). Code that only reads or refreshes the device copy can skip it then.
export const deviceStorageAvailable = typeof indexedDB !== 'undefined'
