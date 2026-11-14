// Request bodies for managing species and monitoring sites (W18DAPPLE-22).
import { z } from 'zod'

const group = z.enum(['bird', 'turtle', 'other'])
const name = z.string().trim().min(1, 'Enter a name.').max(200)
// Optional text: empty means not set
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .nullish()
    .transform((value) => value || null)

// Anyone can add a species from the observation form or offline sync
export const createSpeciesBody = z.object({
  commonName: name,
  group,
  scientificName: optionalText(200),
  gamilaraayYuwaalaraayName: optionalText(200),
})

// needsReview: false approves a species someone else added
export const updateSpeciesBody = z
  .object({
    commonName: name,
    group,
    scientificName: optionalText(200),
    gamilaraayYuwaalaraayName: optionalText(200),
    isActive: z.boolean(),
    needsReview: z.literal(false),
  })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change.')

const latitude = z.number().min(-90).max(90).nullable()
const longitude = z.number().min(-180).max(180).nullable()

// A site has both coordinates or neither
function bothOrNeither(body: { latitude?: number | null; longitude?: number | null }) {
  const hasLat = body.latitude !== undefined && body.latitude !== null
  const hasLng = body.longitude !== undefined && body.longitude !== null
  return hasLat === hasLng
}
const coordinatesMessage = { message: 'Enter both latitude and longitude, or neither.', path: ['latitude'] }

export const createSiteBody = z
  .object({
    name,
    description: optionalText(2000),
    latitude: latitude.default(null),
    longitude: longitude.default(null),
  })
  .refine(bothOrNeither, coordinatesMessage)

export const updateSiteBody = z
  .object({ name, description: optionalText(2000), latitude, longitude, isActive: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change.')
  // Coordinates are changed together, so one cannot be cleared without the other
  .refine((body) => (body.latitude === undefined) === (body.longitude === undefined), coordinatesMessage)
  .refine(bothOrNeither, coordinatesMessage)

export const idParam = z.object({ id: z.uuid() })

export type CreateSpeciesInput = z.infer<typeof createSpeciesBody>
export type UpdateSpeciesInput = z.infer<typeof updateSpeciesBody>
export type CreateSiteInput = z.infer<typeof createSiteBody>
export type UpdateSiteInput = z.infer<typeof updateSiteBody>
