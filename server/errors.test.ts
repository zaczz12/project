import { Hono } from 'hono'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { badRequest, handleError } from './errors.js'

const app = new Hono()
  .get('/bad', () => {
    throw badRequest('Invalid observation', { missing: ['observedAt'] })
  })
  .get('/broken', () => {
    throw new Error('connection refused at db.internal:5432')
  })
  .onError(handleError)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('handleError', () => {
  test('returns the status and message of an ApiError', async () => {
    const res = await app.request('/bad')

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'Invalid observation', details: { missing: ['observedAt'] } })
  })

  test('hides the details of unexpected errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await app.request('/broken')

    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'Something went wrong' })
  })
})
