// In memory ObservationRepository for tests.
import type { NewObservation, Observation, ObservationRepository } from './repository.js'

export class MemoryObservationRepository implements ObservationRepository {
  observations = new Map<string, Observation>()

  async findById(id: string) {
    const observation = this.observations.get(id)
    return observation && structuredClone(observation)
  }

  async insert(values: NewObservation) {
    const observation: Observation = {
      status: 'draft',
      observedAt: null,
      siteId: null,
      locationName: null,
      latitude: null,
      longitude: null,
      locationSource: null,
      locationAccuracyM: null,
      locationNotes: null,
      notes: null,
      data: {},
      ...values,
      version: 1,
      serverUpdatedAt: new Date(),
      deletedAt: null,
    }
    this.observations.set(observation.id, structuredClone(observation))
    return observation
  }
}
