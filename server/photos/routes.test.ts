// @vitest-environment node
import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { beforeEach, expect, test, vi } from 'vitest'
import { handleError } from '../errors.js'
import type { AppEnv } from '../middleware/auth.js'
import { MemoryObservationRepository } from '../observations/memory-repository.js'
import { ObservationService } from '../observations/service.js'
import { photoRoutes } from './routes.js'
import { MAX_PHOTO_BYTES } from '../../shared/photos.js'
import { createObservationBody } from '../observations/validation.js'

const database = vi.hoisted(() => ({ rows: [] as Record<string, unknown>[], insert: vi.fn(), update: vi.fn() }))
vi.mock('../db/client.js', () => ({ getDb: () => ({
  update: () => ({ set: (value: unknown) => { database.update(value); return { where: async () => {} } } }),
  select: () => ({ from: () => ({ where: async () => database.rows }) }),
  insert: () => ({ values: (value: unknown) => { database.insert(value); return { onConflictDoNothing: async () => {} } } }),
}) }))
const owner = randomUUID()
const observationId = randomUUID()
const photoId = randomUUID()
let app: Hono<AppEnv>
beforeEach(async () => {
  vi.restoreAllMocks()
  database.rows = []
  database.insert.mockClear()
  database.update.mockClear()
  const repo = new MemoryObservationRepository()
  await repo.insert({ id: observationId, status: 'draft', categoryId: null, categoryVersionId: null, staffIds: [], data: {}, createdBy: owner, updatedBy: owner, createdAt: new Date(), updatedAt: new Date() })
  app = new Hono<AppEnv>().use('*', async (c, next) => {
    c.set('auth', { user: { id: c.req.header('user') || owner, role: c.req.header('role') === 'supervisor' ? 'supervisor' : 'ranger', username: 'test', displayName: 'Test', mustChangePassword: false }, sessionId: randomUUID(), expiresAt: new Date() })
    await next()
  }).route('/observations', photoRoutes(new ObservationService(repo))).onError(handleError)
  vi.stubEnv('SUPABASE_URL', 'https://example.supabase.co')
  vi.stubEnv('SUPABASE_SERVICE_ROLE_KEY', 'server-secret')
})
const path = () => `/observations/${observationId}/photos/${photoId}`
test('blocks another ranger from listing, uploading or downloading photos', async () => {
  for (const [method, url] of [['GET', path()], ['PUT', path()], ['DELETE', path()], ['GET', `/observations/${observationId}/photos`]]) {
    expect((await app.request(url, { method, headers: { user: randomUUID() } })).status).toBe(403)
  }
  expect(database.insert).not.toHaveBeenCalled()
})
test('owner and supervisor may list photos', async () => {
  expect((await app.request(`/observations/${observationId}/photos`)).status).toBe(200)
  expect((await app.request(`/observations/${observationId}/photos`, { headers: { user: randomUUID(), role: 'supervisor' } })).status).toBe(200)
})
test('rejects oversized uploads and disguised images', async () => {
  expect((await app.request(path(), { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: new Uint8Array(MAX_PHOTO_BYTES + 1) })).status).toBe(413)
  expect((await app.request(path(), { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: 'not an image' })).status).toBe(400)
  expect(database.insert).not.toHaveBeenCalled()
})

test('photo size limit does not intercept observation create or update routes', async () => {
  app.post('/observations', (c) => c.json({ saved: true }))
  app.patch('/observations/:id', (c) => c.json({ saved: true }))
  const body = JSON.stringify({ notes: 'x'.repeat(MAX_PHOTO_BYTES + 1) })
  for (const [method, url] of [['POST', '/observations'], ['PATCH', `/observations/${observationId}`]]) {
    expect((await app.request(url, { method, headers: { 'Content-Type': 'application/json' }, body })).status).toBe(200)
  }
})
test('uploads one binary photo and records the observation and bird field separately', async () => {
  const fetch = vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response('{}'))
  const response = await app.request(`${path()}?fieldKey=birds.bird-uuid.photo`, { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: new Uint8Array([255, 216, 255, 217]) })
  expect(response.status).toBe(201)
  expect(fetch).toHaveBeenCalledOnce()
  expect(database.insert).toHaveBeenCalledWith(expect.objectContaining({ id: photoId, observationId, fieldKey: 'birds.bird-uuid.photo', sizeBytes: 4, contentType: 'image/jpeg' }))
})
test('a retry of an existing photo does not upload again', async () => {
  database.rows = [{ id: photoId, observationId, deletedAt: null }]
  const fetch = vi.spyOn(globalThis, 'fetch')
  expect((await app.request(path(), { method: 'PUT', headers: { 'Content-Type': 'image/jpeg' }, body: new Uint8Array([255, 216, 255, 217]) })).status).toBe(200)
  expect(fetch).not.toHaveBeenCalled()
})

test('serves private photos without allowing browser or shared cache storage', async () => {
  database.rows = [{ id: photoId, observationId, storagePath: `${observationId}/${photoId}.jpg` }]
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(new Uint8Array([255, 216, 255, 217])))
  const response = await app.request(path())
  expect(response.status).toBe(200)
  expect(response.headers.get('cache-control')).toBe('private, no-store')
  expect(response.headers.get('content-type')).toBe('image/jpeg')
})

test('observation payloads reject embedded image bytes even inside bird rows', () => {
  expect(createObservationBody.safeParse({ id: observationId, status: 'draft', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), data: { birds: [{ photo: 'data:image/jpeg;base64,abc' }] } }).success).toBe(false)
})

test('removal soft deletes the photo and is safe to retry', async () => {
  for (let attempt = 0; attempt < 2; attempt++) {
    expect((await app.request(path(), { method: 'DELETE' })).status).toBe(204)
  }
  expect(database.insert).toHaveBeenCalledWith(expect.objectContaining({ id: photoId, observationId, deletedAt: expect.any(Date) }))
  expect(database.update).toHaveBeenCalledWith({ deletedAt: expect.any(Date) })
})
