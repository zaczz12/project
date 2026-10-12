import type { ObservationForm } from '../types/observation'

export function localDateTime(date = new Date()): string {
  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000
  )

  return local.toISOString().slice(0, 16)
}

export function emptyObservation(
  category = ''
): ObservationForm {
  return {
    category,
    observedAt: localDateTime(),
    userIds: [],
    locationId: '',
    locationName: '',
    notes: ''
  }
}

