// Request bodies for the observation routes, and the rules for a complete observation.
import { z } from 'zod'

// Empty or whitespace only text is stored as null
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((value) => value || null)
    .nullish()

// Times come from the device, so they must include a timezone offset
const deviceTime = z.iso.datetime({ offset: true }).transform((value) => new Date(value))

function containsImageData(value: unknown): boolean {
  if (typeof value === 'string') return /^data:image\//i.test(value)
  if (Array.isArray(value)) return value.some(containsImageData)
  if (value && typeof value === 'object') return Object.values(value).some(containsImageData)
  return false
}

const observationFields = {
  status: z.enum(['draft', 'complete']),
  categoryId: z.uuid().nullish(),
  categoryVersionId: z.uuid().nullish(),
  observedAt: deviceTime.nullish(),
  siteId: z.uuid().nullish(),
  locationName: optionalText(200),
  latitude: z.number().min(-90).max(90).nullish(),
  longitude: z.number().min(-180).max(180).nullish(),
  notes: optionalText(10_000),
  staffIds: z.array(z.uuid()).max(50),
  data: z.record(z.string(), z.unknown()).refine((value) => !containsImageData(value), 'Attach photographs separately from observation data.'),
}

// The ID and the created/updated times are generated on the device
export const createObservationBody = z.object({
  ...observationFields,
  id: z.uuid(),
  staffIds: observationFields.staffIds.default([]),
  data: observationFields.data.default({}),
  createdAt: deviceTime,
  updatedAt: deviceTime,
})

export type CreateObservationInput = z.infer<typeof createObservationBody>

// Only the fields that are sent are changed. updatedAt is the device's time of the edit.
// baseVersion is the version the device's copy was edited from. If the observation has
// been changed since, the edit is a sync conflict (see ObservationService.update).
export const updateObservationBody = z
  .object({
    ...observationFields,
    updatedAt: deviceTime,
    baseVersion: z.number().int().min(1),
  })
  .partial()

export type UpdateObservationInput = z.infer<typeof updateObservationBody>

export const observationIdParam = z.object({ id: z.uuid() })

export const listObservationsQuery = z.object({
  status: observationFields.status.optional(),
})

type CompletionFields = {
  categoryId?: string | null
  categoryVersionId?: string | null
  observedAt?: Date | null
  siteId?: string | null
  locationName?: string | null
  staffIds: string[]
}

// Returns the fields a complete observation is missing. Drafts can be saved without them.
export function missingRequiredFields(observation: CompletionFields): string[] {
  const missing: string[] = []
  if (!observation.categoryId || !observation.categoryVersionId) missing.push('categoryId')
  if (!observation.observedAt) missing.push('observedAt')
  if (observation.staffIds.length === 0) missing.push('staffIds')
  if (!observation.siteId && !observation.locationName) missing.push('location')
  return missing
}
