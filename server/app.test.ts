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
})
