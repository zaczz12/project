import type { Observation, ObservationForm, CreateObservationInput, CompletionStatus } from '../types/observation'

export function localDateTime(date = new Date()): string {
  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000
  )
  return local.toISOString().slice(0, 16)
}

// Create the initial observation form
export function emptyObservation(
  category?: {
    id: string
    categoryVersionId: string
  },
): ObservationForm {
  return {
    categoryId: category?.id ?? null,
    categoryVersionId: category?.categoryVersionId ?? null,
    observedAt: localDateTime(),
    staffIds: [],
    siteId: null,
    locationName: '',
    latitude: undefined,
    longitude: undefined,
    notes: '',
  }
}

// Observations must have the following fields.
export function validateObservation(form: ObservationForm): string | null {
  if (!form.categoryId || !form.categoryVersionId) {
    return 'Select an activity category.'
  }

  if (!form.observedAt || Number.isNaN(new Date(form.observedAt).getTime())
  ) {
    return 'Enter a valid date and time.'
  }

  if (form.staffIds.length === 0) {
    return 'Select at least one staff member.'
  }

  if (!form.siteId && !form.locationName.trim()) {
    return 'Choose a monitoring site or enter a location name.'
  }

  return null
}

// Converts an existing API observation into form input values
export function observationToForm(observation: Observation): ObservationForm {
  return {
    categoryId: observation.categoryId,
    categoryVersionId: observation.categoryVersionId,
    observedAt: observation.observedAt
      ? localDateTime(new Date(observation.observedAt))
      : '',
    staffIds: observation.staffIds,
    siteId: observation.siteId,
    locationName: observation.locationName ?? '',
    latitude: observation.latitude ?? undefined,
    longitude: observation.longitude ?? undefined,
    notes: observation.notes ?? '',
  }
}

// Convert form values into the backend's PATCH payload
export function observationPayload(form: ObservationForm, status: CompletionStatus, updatedAt = new Date().toISOString()): Omit<CreateObservationInput, 'id' | 'createdAt' | 'data'>  {
  return {
    status,
    categoryId: form.categoryId,
    categoryVersionId: form.categoryId
      ? form.categoryVersionId
      : null,
    observedAt: form.observedAt
      ? new Date(form.observedAt).toISOString()
      : null,
    staffIds: [...new Set(form.staffIds)],
    siteId: form.siteId,
    locationName: form.locationName.trim() || null,
    longitude: form.longitude === undefined ? undefined : form.longitude,
    latitude: form.latitude === undefined ? undefined : form.latitude,
    notes: form.notes.trim() || null,
    updatedAt,
  }
}

// Convert form values into the backend's POST payload
export function newObservationPayload(form: ObservationForm, status: CompletionStatus, timestamp = new Date().toISOString(), id = crypto.randomUUID()): CreateObservationInput {
  return {
    ...observationPayload(form, status, timestamp),
    //To implement specific details for each category in the later sprint
    data: {},
    id,
    createdAt: timestamp,
  }
}