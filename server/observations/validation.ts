// Request bodies for the observation routes.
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

const observationFields = {
  status: z.enum(['draft', 'complete']),
  categoryId: z.uuid(),
  categoryVersionId: z.uuid(),
  observedAt: deviceTime.nullish(),
  siteId: z.uuid().nullish(),
  locationName: optionalText(200),
  notes: optionalText(10_000),
  staffIds: z.array(z.uuid()).max(50),
  data: z.record(z.string(), z.unknown()),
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

export const observationIdParam = z.object({ id: z.uuid() })

export const listObservationsQuery = z.object({
  status: observationFields.status.optional(),
})
