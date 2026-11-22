import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { and, eq, isNull } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client.js'
import { photos } from '../db/schema.js'
import { badRequest, notFound, unavailable } from '../errors.js'
import type { AppEnv } from '../middleware/auth.js'
import type { ObservationService } from '../observations/service.js'
import { MAX_PHOTO_BYTES } from '../../shared/photos.js'

const storageUnavailable = () =>
  unavailable('photo_storage_unavailable', 'Photos are unavailable right now. Please try again later.')

// Photo requests are proxied through the server so the service role key is not shown to the client
async function storage(path: string, init?: RequestInit) {
  const url = process.env.SUPABASE_URL
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) {
    console.error('Photo storage is not configured. Set SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY.')
    throw storageUnavailable()
  }
  const response = await fetch(`${url}/storage/v1/${path}`, {
    ...init,
    headers: { apikey: key, Authorization: `Bearer ${key}`, ...init?.headers },
  }).catch((err) => {
    console.error('Photo storage could not be reached:', err)
    throw storageUnavailable()
  })

  if (response.ok) {
    return response
  }

  // Supabase can answer 400 and put the real status in the body
  const body = (await response.json().catch(() => null)) as { statusCode?: string | number; message?: string } | null
  const status = Number(body?.statusCode) || response.status
  if (status === 404 && !init) {
    throw notFound('Photo not found.')
  }
  if (status === 413) {
    throw badRequest('invalid_request', 'Photo exceeds the maximum upload size.')
  }
  console.error(`Photo storage request failed (${status}):`, body?.message ?? response.statusText)
  throw storageUnavailable()
}

export function photoRoutes(observations: ObservationService) {
  const routes = new Hono<AppEnv>()
  routes.use('/:id/photos/*', bodyLimit({ maxSize: MAX_PHOTO_BYTES, onError: (c) => c.json({ error: 'invalid_request', message: 'Photo exceeds the maximum upload size.' }, 413) }))
  
  routes.use('/:id/photos/*', async (c, next) => {
    if (!z.uuid().safeParse(c.req.param('id')).success) throw notFound('Observation not found.')
    await observations.get(c.get('auth').user, c.req.param('id')!)
    c.header('Cache-Control', 'private, no-store')
    await next()
  })

  routes.get('/:id/photos', async (c) => {
    await observations.get(c.get('auth').user, c.req.param('id'))
    c.header('Cache-Control', 'private, no-store')
    return c.json(await getDb().select({ id: photos.id, fieldKey: photos.fieldKey }).from(photos).where(and(eq(photos.observationId, c.req.param('id')), isNull(photos.deletedAt))))
  })
  
  routes.put('/:id/photos/:photoId', async (c) => {
    const id = c.req.param('photoId')

    // The photo ID must be a UUID
    if (!z.uuid().safeParse(id).success) {
      throw badRequest('invalid_request', 'Invalid photo ID.')
    }

    // Optional fieldKey that needs to be less than 512 characters
    const fieldKey = c.req.query('fieldKey') || null
    if (fieldKey && fieldKey.length > 512) {
      throw badRequest('invalid_request', 'Invalid photo field.')
    }

    // Ensure JPEG format
    if (c.req.header('content-type') !== 'image/jpeg') {
      throw badRequest('invalid_request', 'Choose a JPEG photo.')
    }

    // Validate image size
    const bytes = new Uint8Array(await c.req.arrayBuffer())
    if (bytes.length < 4 || bytes[0] !== 255 || bytes[1] !== 216 || bytes[2] !== 255) {
      throw badRequest('invalid_request', 'The photo is not a JPEG image.')
    }

    const [existing] = await getDb().select().from(photos).where(eq(photos.id, id))

    // Check if the photo exists for the same observation
    if (existing) {
      if (existing.observationId !== c.req.param('id') || existing.deletedAt) {
        throw badRequest('duplicate_id', 'This photo ID is already in use.')
      }
      return c.json({ id })
    }

    const storagePath = `${c.req.param('id')}/${id}.jpg`
    const bucket = encodeURIComponent(process.env.SUPABASE_PHOTO_BUCKET || 'observation-photos')
    await storage(`object/${bucket}/${storagePath}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg', 'x-upsert': 'true' }, body: bytes })
    await getDb().insert(photos).values({ id, observationId: c.req.param('id'), fieldKey, storagePath, contentType: 'image/jpeg', sizeBytes: bytes.length, createdBy: c.get('auth').user.id, createdAt: new Date() }).onConflictDoNothing()
    
    return c.json({ id }, 201)
  })

  routes.get('/:id/photos/:photoId', async (c) => {
    if (!z.uuid().safeParse(c.req.param('photoId')).success) {
      throw notFound('Photo not found.')
    }

    // Check if the photo exists and is not deleted for the observation
    const [photo] = await getDb().select().from(photos).where(and(eq(photos.id, c.req.param('photoId')), eq(photos.observationId, c.req.param('id')), isNull(photos.deletedAt)))
    if (!photo) {
      throw notFound('Photo not found.')
    }

    const bucket = encodeURIComponent(process.env.SUPABASE_PHOTO_BUCKET || 'observation-photos')
    const response = await storage(`object/authenticated/${bucket}/${photo.storagePath}`)

    return c.body(await response.arrayBuffer(), 200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' })
  })

  routes.delete('/:id/photos/:photoId', async (c) => {
    const id = c.req.param('photoId')
    const observationId = c.req.param('id')

    if (!z.uuid().safeParse(id).success) {
      throw notFound('Photo not found.')
    }

    const deletedAt = new Date()
    // A tombstone also handles a deletion arriving before an in-flight upload.
    // Keep private images for the soft-delete process.
    await getDb().insert(photos).values({ id, observationId, storagePath: `${observationId}/${id}.jpg`, contentType: 'image/jpeg', sizeBytes: 0, createdBy: c.get('auth').user.id, createdAt: deletedAt, deletedAt }).onConflictDoNothing()
    await getDb().update(photos).set({ deletedAt }).where(and(eq(photos.id, id), eq(photos.observationId, observationId), isNull(photos.deletedAt)))
    return c.body(null, 204)
  })
  return routes
}
