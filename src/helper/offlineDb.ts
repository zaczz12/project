import Dexie, { type EntityTable } from 'dexie'
import type { Observation } from '../types/observation'

export type offlineObservation = Observation & {
  syncStatus: "pending"
}

class ObservationDatabase extends Dexie {
  observations!: EntityTable<offlineObservation, 'id'>

  constructor() {
    super('ObservationDatabase')

    this.version(1).stores({
      observations: 'id, syncStatus, observedAt',
    })
  }
}

export const offlineDb = new ObservationDatabase()