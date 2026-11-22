import type { Observation, ObservationForm, CreateObservationInput, CompletionStatus, FieldDefinition, SpeciesOption } from '../types/observation'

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
    accuracy: undefined,
    source: null,
    notes: '',
    data: {},
  }
}

// Observations must have the following fields.
export function validateObservation(form: ObservationForm): string | null {
  const errors: string[] = []
  if (!form.categoryId || !form.categoryVersionId) {
    errors.push('Select an activity category.')
  }

  if (!form.observedAt || Number.isNaN(new Date(form.observedAt).getTime())) {
    errors.push('Enter a valid date and time.')
  }

  if (form.staffIds.length === 0) {
    errors.push('Select at least one staff member.')
  }

  if (!form.siteId && !form.locationName.trim()) {
    errors.push('Choose a monitoring site or enter a location name.')
  }

  if (form.latitude !== undefined && (!Number.isFinite(form.latitude) || form.latitude < -90 || form.latitude > 90)) {
    errors.push('Latitude must be within the range of -90 and 90.')
  }

  if (form.longitude !== undefined && (!Number.isFinite(form.longitude) || form.longitude < -180 || form.longitude > 180)) {
    errors.push('Longitude must be within the range of -180 and 180.')
  }

  return errors.length ? errors.join('\n') : null
}

export function validateActivityFields(fields: FieldDefinition[], data: Record<string, unknown>, photoKeys: Set<string> = new Set(), prefix = ''): string | null {
  const errors: string[] = []

  for (const field of fields) {
    const photoPath = prefix ? `${prefix}.${field.key}` : field.key
    const value = field.type === 'photo' ? (photoKeys.has(photoPath) || (typeof data[field.key] === 'string' && /^data:image\//i.test(data[field.key] as string)) ? true : undefined) : data[field.key]
    const required = field.required || (field.requiredWhen && data[field.requiredWhen.field] === field.requiredWhen.equals)
    const empty = value === undefined || value === null || (typeof value === 'string' && !value.trim()) || (Array.isArray(value) && !value.length)

    // Check if the field is mandatory and add an error if it is empty
    if (required && empty) {
      errors.push(`Enter ${field.label}.`)
      continue
    } else if (!required && empty) {
      continue
    }

    // Check if the number follows the correct validation rules
    if (field.type === 'number') {
      // Checks if the value is a number and not infinite
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        errors.push(`Enter a valid number for ${field.label}.`)
        continue
      }

      // Check if the value is within the min/max range and provide a error otherwise.
      const observedCount = field.key === 'count' && fields.some((sibling) => sibling.type === 'species')
      const min = observedCount ? Math.max(field.min ?? 1, 1) : field.min
      if (min !== undefined && value < min) {
        errors.push(`${field.label} must be at least ${min}.`)
      } else if (field.max !== undefined && value > field.max) {
        errors.push(`${field.label} must be no more than ${field.max}.`)
      }
    }

    // Check if the select field has been selected.
    if (field.type === 'select' && !field.options?.some((option) => option.value === value)) {
      errors.push(`Choose an option for ${field.label}.`)
    }

    // Run checks for nested types in a group field
    if (field.type === 'group' && field.fields) {
      const items = Array.isArray(value) ? value : [value]
      for (const [index, item] of items.entries()) {
        if (item && typeof item === 'object' && !Array.isArray(item)) {
          const nestedErrors = validateActivityFields(
            field.fields,
            item as Record<string, unknown>,
            photoKeys,
            `${photoPath}.${String((item as Record<string, unknown>)._id ?? `${field.key}-${index}`)}`,
          )
          if (nestedErrors) {
            errors.push(...nestedErrors.split('\n').map((error) =>
              `${field.label} entry ${index + 1}: ${error}`,
            ))
          }
        } else {
          errors.push(`${field.label} entry ${index + 1} is not valid.`)
        }
      }
    }
  }

  return errors.length ? errors.join('\n') : null
}

export function validateOnlineSpeciesEntries(fields: FieldDefinition[] = [], data: Record<string, unknown>, species: SpeciesOption[]): string | null {
  const errors: string[] = []

  for (const field of fields) {
    const value = data[field.key]

    if (field.type === 'species') {
      if (value === undefined || value === null || value === '') {
        continue
      }
      const speciesValue = typeof value === 'string' ? value.trim() : String(value)
      if (!speciesValue) {
        continue
      }

      const isValid = species.some((animal) =>
        animal.id === speciesValue || animal.commonName.toLowerCase() === speciesValue.toLowerCase()
        || (animal.scientificName ?? '').toLowerCase() === speciesValue.toLowerCase()
      )

      if (!isValid) {
        errors.push(`${field.label} must be an existing species. Add the species if it doesn't exist.`)
      }
    }

    // Combine errors for group type data
    if (field.type === 'group' && field.fields) {
      const groupItems = Array.isArray(value) ? value as Record<string, unknown>[] : [value as Record<string, unknown>]
      for (const [index, item] of groupItems.entries()) {
        if (!item || typeof item !== 'object') {
          continue
        }
        const nestedError = validateOnlineSpeciesEntries(field.fields, item as Record<string, unknown> ?? {}, species)
        if (nestedError) {
          errors.push(...nestedError.split('\n').map((error) =>
            `${field.label} entry ${index + 1}: ${error}`,
          ))
        }
      }
    }
  }

  // Return all errors or null if there are none
  return errors.length ? errors.join('\n') : null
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
    accuracy: observation.locationAccuracyM ?? undefined,
    source: observation.locationSource ?? null,
    notes: observation.notes ?? '',
    data: observation.data ?? {},
  }
}

// Convert form values into the backend's PATCH payload
export function observationPayload(form: ObservationForm, status: CompletionStatus, updatedAt = new Date().toISOString()): Omit<CreateObservationInput, 'id' | 'createdAt'>  {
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
    locationAccuracyM: form.accuracy === undefined ? undefined : form.accuracy,
    locationSource: form.source ?? null,
    notes: form.notes.trim() || null,
    data: form.data ?? {},
    updatedAt,
  }
}

// Convert form values into the backend's POST payload
export function newObservationPayload(form: ObservationForm, status: CompletionStatus, timestamp = new Date().toISOString(), id = crypto.randomUUID()): CreateObservationInput {
  return {
    ...observationPayload(form, status, timestamp),
    id,
    createdAt: timestamp,
  }
}
