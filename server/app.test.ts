import { describe, expect, test } from 'vitest'
import app from './app.js'

describe('API', () => {
  test('GET /api/health returns ok', async () => {
    const res = await app.request('/api/health')

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'ok' })
  })

  test('unknown routes need a login', async () => {
    const res = await app.request('/api/does-not-exist')

    expect(res.status).toBe(401)
  })

  test.each(['/observations', '/observations/2b8c6f0e-3c1a-4d2e-9f4b-1a2b3c4d5e6f', '/categories', '/sites', '/staff'])(
    'GET /api%s needs a login',
    async (path) => {
      const res = await app.request(`/api${path}`)

      expect(res.status).toBe(401)
    },
  )

  test('POST /api/observations needs a login', async () => {
    const res = await app.request('/api/observations', { method: 'POST', body: '{}' })

    expect(res.status).toBe(401)
  })
})
