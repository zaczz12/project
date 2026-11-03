import Dexie, { type EntityTable } from 'dexie'
import type { Observation } from '../types/observation'
import type { DeviceCategory } from './categories'

export type offlineObservation = Observation & {
  syncStatus: "pending"
}

// The lists the observation form needs, copied to the device for offline use
export type ReferenceKey = 'categories' | 'sites' | 'staff'

export type CachedList = {
  key: ReferenceKey
  items: unknown[]
  savedAt: string
}

class ObservationDatabase extends Dexie {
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
  }
}

export const offlineDb = new ObservationDatabase()

// False where the browser has no IndexedDB (e.g. the test environment or a browser that
// blocks storage). Code that only reads or refreshes the device copy can skip it then.
export const deviceStorageAvailable = typeof indexedDB !== 'undefined'
