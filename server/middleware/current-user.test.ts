import { randomUUID } from 'node:crypto'
import { Hono } from 'hono'
import { describe, expect, test } from 'vitest'
import { requireUser, type AuthEnv } from './current-user.js'

const app = new Hono<AuthEnv>().get('/me', requireUser, (c) => c.json(c.get('user')))

describe('requireUser', () => {
  test('sets the current user from the X-User-Id header', async () => {
    const id = randomUUID()
    const res = await app.request('/me', { headers: { 'X-User-Id': id } })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ id })
  })

  test('returns 401 without the header', async () => {
    const res = await app.request('/me')

    expect(res.status).toBe(401)
  })

  test('returns 401 when the header is not a UUID', async () => {
    const res = await app.request('/me', { headers: { 'X-User-Id': 'ranger1' } })

    expect(res.status).toBe(401)
  })
})
