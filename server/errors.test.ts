import { Hono } from 'hono'
import { afterEach, describe, expect, test, vi } from 'vitest'
import { badRequest, handleError, notFound } from './errors.js'

const app = new Hono()
  .get('/bad', () => {
    throw badRequest('missing_required_fields', 'Fill in the required fields before saving.', { missing: ['observedAt'] })
  })
  .get('/missing', () => {
    throw notFound('This observation could not be found.')
  })
  .get('/broken', () => {
    throw new Error('connection refused at db.internal:5432')
  })
  .onError(handleError)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('handleError', () => {
  test('returns the status, code and message of an ApiError', async () => {
    const res = await app.request('/bad')

    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({
      error: 'missing_required_fields',
      message: 'Fill in the required fields before saving.',
      details: { missing: ['observedAt'] },
    })
  })

  test('leaves out details when there are none', async () => {
    const res = await app.request('/missing')

    expect(res.status).toBe(404)
    expect(await res.json()).toEqual({ error: 'not_found', message: 'This observation could not be found.' })
  })

  test('hides the details of unexpected errors', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {})

    const res = await app.request('/broken')

    expect(res.status).toBe(500)
    expect(await res.json()).toEqual({ error: 'internal_error', message: 'Something went wrong. Please try again.' })
  })
})
