// Mounted at /api after requireAuth, so these are /api/categories, /api/sites, /api/species
// and /api/staff and need a logged in user.
//
// Managing species and sites is for administrators only (W18DAPPLE-22):
//   GET   /api/species/all   -> every species, including archived and ones needing review
//   PATCH /api/species/:id   { commonName?, group?, scientificName?, gamilaraayYuwaalaraayName?, isActive?, needsReview?: false }
//   GET   /api/sites/all     -> every site, including archived ones
//   POST  /api/sites         { name, description?, latitude?, longitude? }
//   PATCH /api/sites/:id     { name?, description?, latitude?, longitude?, isActive? }
//
// POST /api/species stays open to everyone, because Rangers add species from the observation
// form and offline sync. Species added by anyone but an administrator are marked needsReview.
import { Hono, type Context } from 'hono'
import type { z } from 'zod'
import { badRequest, conflict, notFound } from '../errors.js'
import { type AppEnv, requireRole } from '../middleware/auth.js'
import type { ReferenceRepository } from './repository.js'
import { createSiteBody, createSpeciesBody, idParam, updateSiteBody, updateSpeciesBody } from './validation.js'

async function parseBody<T extends z.ZodType>(c: Context, schema: T): Promise<z.infer<T>> {
  const body: unknown = await c.req.json().catch(() => {
    throw badRequest('invalid_json', 'The request body must be JSON.')
  })
  const result = schema.safeParse(body)
  if (!result.success) {
    throw badRequest('invalid_request', 'Some fields are not valid.', result.error.issues)
  }
  return result.data
}

function id(c: Context, message: string) {
  const result = idParam.safeParse(c.req.param())
  if (!result.success) throw notFound(message)
  return result.data.id
}

// The unique indexes on names catch duplicates, including races between two requests
async function uniqueName<T>(write: () => Promise<T>, message: string) {
  try {
    return await write()
  } catch (err) {
    if (isUniqueViolation(err)) throw conflict('name_taken', message)
    throw err
  }
}

function isUniqueViolation(err: unknown) {
  const cause = err instanceof Error && err.cause ? err.cause : err
  return typeof cause === 'object' && cause !== null && 'code' in cause && cause.code === '23505'
}

const SPECIES_NOT_FOUND = 'This species could not be found.'
const SITE_NOT_FOUND = 'This site could not be found.'
const SPECIES_TAKEN = 'There is already a species with that name in this group.'
const SITE_TAKEN = 'There is already a site with that name.'

export function referenceRoutes(repo: ReferenceRepository) {
  const routes = new Hono<AppEnv>()
  const adminOnly = requireRole('administrator')

  routes.get('/categories', async (c) => c.json(await repo.listCategories()))
  routes.get('/sites', async (c) => c.json(await repo.listSites()))
  routes.get('/staff', async (c) => c.json(await repo.listStaff()))
  routes.get('/species', async (c) => c.json(await repo.listSpecies()))

  // Returns 201 with the new species, or 200 with the existing one if the name is already in
  // the list, so two devices syncing the same new name end up with the same species.
  routes.post('/species', async (c) => {
    const input = await parseBody(c, createSpeciesBody)
    const user = c.get('auth').user

    const existing = await repo.findSpeciesByName(input.group, input.commonName)
    if (existing) return c.json(existing, 200)

    try {
      const created = await repo.createSpecies({
        ...input,
        needsReview: user.role !== 'administrator',
        createdBy: user.id,
      })
      return c.json(created, 201)
    } catch (err) {
      // Someone else added it at the same moment
      const added = isUniqueViolation(err) && (await repo.findSpeciesByName(input.group, input.commonName))
      if (added) return c.json(added, 200)
      throw err
    }
  })

  routes.get('/species/all', adminOnly, async (c) => c.json(await repo.listAllSpecies()))

  routes.patch('/species/:id', adminOnly, async (c) => {
    const speciesId = id(c, SPECIES_NOT_FOUND)
    const input = await parseBody(c, updateSpeciesBody)
    const updated = await uniqueName(() => repo.updateSpecies(speciesId, input), SPECIES_TAKEN)
    if (!updated) throw notFound(SPECIES_NOT_FOUND)
    return c.json(updated)
  })

  routes.get('/sites/all', adminOnly, async (c) => c.json(await repo.listAllSites()))

  routes.post('/sites', adminOnly, async (c) => {
    const input = await parseBody(c, createSiteBody)
    return c.json(await uniqueName(() => repo.createSite(input), SITE_TAKEN), 201)
  })

  routes.patch('/sites/:id', adminOnly, async (c) => {
    const siteId = id(c, SITE_NOT_FOUND)
    const input = await parseBody(c, updateSiteBody)
    const updated = await uniqueName(() => repo.updateSite(siteId, input), SITE_TAKEN)
    if (!updated) throw notFound(SITE_NOT_FOUND)
    return c.json(updated)
  })

  return routes
}
