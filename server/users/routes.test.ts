import { randomUUID } from 'node:crypto'
import bcrypt from 'bcryptjs'
import { Hono } from 'hono'
import { beforeEach, describe, expect, test } from 'vitest'
import { handleError } from '../errors.js'
import type { AppEnv } from '../middleware/auth.js'
import type { UserRole } from '../services/auth.service.js'
import { MemoryUserRepository } from './memory-repository.js'
import { userRoutes } from './routes.js'
import { UserService } from './service.js'

let repo: MemoryUserRepository
let app: Hono<AppEnv>
let adminId: string

beforeEach(() => {
  repo = new MemoryUserRepository()
  adminId = repo.add({ username: 'admin', displayName: 'Zoe Admin', role: 'administrator' }).id
  app = new Hono<AppEnv>()
    .basePath('/api')
    // Stands in for requireAuth: logs in as the user and role in the test headers
    .use('*', async (c, next) => {
      c.set('auth', {
        user: {
          id: c.req.header('X-Test-User') ?? adminId,
          username: 'test',
          displayName: 'Test',
          role: (c.req.header('X-Test-Role') ?? 'administrator') as UserRole,
          mustChangePassword: false,
        },
        sessionId: randomUUID(),
        expiresAt: new Date(Date.now() + 60_000),
      })
      await next()
    })
    .route('/users', userRoutes(new UserService(repo)))
    .onError(handleError)
})

function send(method: string, path: string, body?: unknown, role: UserRole = 'administrator', userId = adminId) {
  return app.request(`/api/users${path}`, {
    method,
    headers: { 'Content-Type': 'application/json', 'X-Test-Role': role, 'X-Test-User': userId },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
}

function readJson(res: Response) {
  return res.json() as Promise<Record<string, unknown>>
}

const newRanger = {
  username: 'Kevin_B',
  displayName: 'Kevin B',
  role: 'ranger',
  password: 'brolga river',
}

describe('only administrators can manage users', () => {
  test('rangers and supervisors get 403 not permitted', async () => {
    for (const role of ['ranger', 'supervisor'] as const) {
      const res = await send('GET', '', undefined, role)
      expect(res.status).toBe(403)
      expect((await readJson(res)).error).toBe('not_permitted')
      expect((await send('POST', '', newRanger, role)).status).toBe(403)
    }
  })
})

describe('GET /api/users', () => {
  test('lists users without password hashes', async () => {
    repo.add({ username: 'kevin', displayName: 'Kevin B' })

    const res = await send('GET', '')

    expect(res.status).toBe(200)
    const users = (await res.json()) as Record<string, unknown>[]
    expect(users.map((u) => u.username)).toEqual(['kevin', 'admin'])
    expect(users[0]).not.toHaveProperty('passwordHash')
  })
})

describe('POST /api/users', () => {
  test('creates a user with a hashed temporary password by default', async () => {
    const res = await send('POST', '', newRanger)

    expect(res.status).toBe(201)
    const user = await readJson(res)
    expect(user).toMatchObject({ username: 'kevin_b', displayName: 'Kevin B', role: 'ranger', mustChangePassword: true })
    const stored = [...repo.users.values()].find((u) => u.username === 'kevin_b')!
    expect(stored.passwordHash).not.toBe('brolga river')
    expect(await bcrypt.compare('brolga river', stored.passwordHash)).toBe(true)
  })

  test('an administrator can set a password the user keeps', async () => {
    const res = await send('POST', '', { ...newRanger, temporary: false })

    expect((await readJson(res)).mustChangePassword).toBe(false)
  })

  test('refuses a username that is already taken, ignoring case', async () => {
    await send('POST', '', newRanger)

    const res = await send('POST', '', { ...newRanger, username: 'KEVIN_B' })

    expect(res.status).toBe(409)
    expect((await readJson(res)).error).toBe('username_taken')
  })

  test('refuses a weak password with a plain message', async () => {
    const res = await send('POST', '', { ...newRanger, password: 'short' })

    expect(res.status).toBe(400)
    expect(await readJson(res)).toMatchObject({ error: 'weak_password' })
  })

})

describe('PATCH /api/users/:id', () => {
  test('deactivating a user logs them out and keeps their account', async () => {
    const { id } = repo.add({ username: 'kevin' })

    const res = await send('PATCH', `/${id}`, { isActive: false })

    expect((await readJson(res)).isActive).toBe(false)
    expect(repo.loggedOut).toContain(id)
    expect(repo.users.has(id)).toBe(true)
  })

  test('administrators cannot deactivate themselves or remove their own admin role', async () => {
    for (const body of [{ isActive: false }, { role: 'ranger' }]) {
      const res = await send('PATCH', `/${adminId}`, body)
      expect(res.status).toBe(400)
      expect((await readJson(res)).error).toBe('cannot_change_own_account')
    }
  })

})

describe('PUT /api/users/:id/password', () => {
  test('resets a password, makes it temporary and logs the user out', async () => {
    const { id } = repo.add({ username: 'kevin' })

    const res = await send('PUT', `/${id}/password`, { password: 'emu creek camp' })

    expect(res.status).toBe(200)
    expect((await readJson(res)).mustChangePassword).toBe(true)
    expect(await bcrypt.compare('emu creek camp', repo.users.get(id)!.passwordHash)).toBe(true)
    expect(repo.loggedOut).toContain(id)
  })

})
