import { Hono } from 'hono'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { createApp } from '../app.js'
import { type AppEnv, requireAuth, requireRole } from '../middleware/auth.js'
import { FakeAuthRepository } from '../repositories/auth.repository.fake.js'
import { createAuthService } from '../services/auth.service.js'

const PASSWORD = 'brolga river'
const DAY_MS = 24 * 60 * 60 * 1000

let repo: FakeAuthRepository
let app: ReturnType<typeof createApp>

beforeEach(() => {
  // Only Date is faked, so bcrypt's own timers keep working
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-10T00:00:00Z'))
  repo = new FakeAuthRepository()
  app = createApp({ authRepository: repo })
})

afterEach(() => {
  vi.useRealTimers()
})

type ResponseBody = {
  user: Record<string, unknown>
  expiresAt: string
  error: string
  message: string
}

function json(res: Response): Promise<ResponseBody> {
  return res.json() as Promise<ResponseBody>
}

function advance(ms: number) {
  vi.setSystemTime(new Date(Date.now() + ms))
}

function login(username: string, password: string, url = '/api/auth/login') {
  return app.request(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  })
}

// Extracts "session=..." from Set-Cookie for use as a Cookie header
function sessionCookie(res: Response): string {
  const setCookie = res.headers.get('set-cookie') ?? ''
  const match = /session=[^;]*/.exec(setCookie)
  if (!match) throw new Error(`No session cookie in: ${setCookie}`)
  return match[0]
}

async function loggedInCookie(username = 'kevin', password = PASSWORD) {
  const res = await login(username, password)
  expect(res.status).toBe(200)
  return sessionCookie(res)
}

function get(path: string, cookie?: string) {
  return app.request(path, { headers: cookie ? { Cookie: cookie } : {} })
}

function post(path: string, body: unknown, cookie?: string) {
  return app.request(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) },
    body: JSON.stringify(body),
  })
}

describe('POST /api/auth/login', () => {
  test('valid credentials log in and return the name and role (AC1)', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD, displayName: 'Kevin B' })

    const res = await login('kevin', PASSWORD)

    expect(res.status).toBe(200)
    const body = await json(res)
    expect(body.user).toEqual({
      id: user.id,
      username: 'kevin',
      displayName: 'Kevin B',
      role: 'ranger',
      mustChangePassword: false,
    })
    expect(body.expiresAt).toBe('2026-11-09T00:00:00.000Z')
    expect(body.user.passwordHash).toBeUndefined()
    expect(repo.sessionsOf(user.id)).toHaveLength(1)
  })

  test('sets a long-lived HttpOnly, SameSite=Strict cookie (AC6)', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD })

    const res = await login('kevin', PASSWORD)
    const setCookie = res.headers.get('set-cookie') ?? ''

    expect(setCookie).toContain('HttpOnly')
    expect(setCookie).toContain('SameSite=Strict')
    expect(setCookie).toContain('Path=/api')
    expect(setCookie).toContain(`Max-Age=${30 * 24 * 60 * 60}`)
    expect(setCookie).not.toContain('Secure') // plain http in tests
    expect(res.headers.get('cache-control')).toBe('no-store')
  })

  test('the cookie is Secure over HTTPS', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD })

    const res = await login('kevin', PASSWORD, 'https://example.com/api/auth/login')

    expect(res.headers.get('set-cookie')).toContain('Secure')
  })

  test('the database stores a hash of the token, not the token', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })

    const cookie = await loggedInCookie()
    const token = cookie.slice('session='.length)

    const [session] = repo.sessionsOf(user.id)
    expect(session.tokenHash).not.toBe(token)
    expect(session.tokenHash).toMatch(/^[0-9a-f]{64}$/)
  })

  test('usernames ignore case and extra spaces', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD })

    const res = await login('  Kevin ', PASSWORD)

    expect(res.status).toBe(200)
  })

  test('a wrong password does not create a session (AC2)', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })

    const res = await login('kevin', 'wrong password')

    expect(res.status).toBe(401)
    expect(await json(res)).toEqual({
      error: 'invalid_credentials',
      message: 'Incorrect username or password',
    })
    expect(res.headers.get('set-cookie')).toBeNull()
    expect(repo.sessionsOf(user.id)).toHaveLength(0)
    expect(user.failedLoginAttempts).toBe(1)
  })

  test('an unknown username gets the same reply as a wrong password (AC2)', async () => {
    const res = await login('nobody', PASSWORD)

    expect(res.status).toBe(401)
    expect(await json(res)).toEqual({
      error: 'invalid_credentials',
      message: 'Incorrect username or password',
    })
  })

  test('missing fields are rejected', async () => {
    expect((await login('', PASSWORD)).status).toBe(400)
    expect((await login('kevin', '')).status).toBe(400)
    const notJson = await app.request('/api/auth/login', { method: 'POST', body: 'hello' })
    expect(notJson.status).toBe(400)
  })

  test('5 wrong passwords in a row lock the account for 15 minutes (AC3)', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })

    for (let i = 0; i < 4; i++) {
      expect((await login('kevin', 'wrong password')).status).toBe(401)
    }
    const fifth = await login('kevin', 'wrong password')
    expect(fifth.status).toBe(429)
    expect(fifth.headers.get('retry-after')).toBe(String(15 * 60))
    expect(await json(fifth)).toMatchObject({
      error: 'account_locked',
      message: 'Too many tries. Please wait 15 minutes, or ask your manager to unlock your account.',
    })

    // Even the right password is refused while locked
    advance(14 * 60 * 1000)
    expect((await login('kevin', PASSWORD)).status).toBe(429)
    expect(repo.sessionsOf(user.id)).toHaveLength(0)

    // After 15 minutes it works again and the count is reset
    advance(60 * 1000)
    expect((await login('kevin', PASSWORD)).status).toBe(200)
    expect(user.failedLoginAttempts).toBe(0)
    expect(user.lockedUntil).toBeNull()
  })

  test('a successful login resets the count of failed attempts', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })

    for (let i = 0; i < 4; i++) await login('kevin', 'wrong password')
    await login('kevin', PASSWORD)
    for (let i = 0; i < 4; i++) await login('kevin', 'wrong password')

    expect(user.lockedUntil).toBeNull()
    expect(user.failedLoginAttempts).toBe(4)
  })

  test('a deactivated account cannot log in', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD, isActive: false })

    const right = await login('kevin', PASSWORD)
    expect(right.status).toBe(403)
    expect((await json(right)).error).toBe('account_inactive')

    expect((await login('kevin', 'wrong password')).status).toBe(401)
  })

  test('expired sessions of the user are cleaned up at login', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })
    await loggedInCookie()

    advance(31 * DAY_MS)
    await loggedInCookie()

    expect(repo.sessionsOf(user.id)).toHaveLength(1)
  })
})

describe('protected routes (AC5)', () => {
  test('are refused without a session', async () => {
    const res = await get('/api/auth/me')

    expect(res.status).toBe(401)
    expect(await json(res)).toEqual({ error: 'not_authenticated', message: 'Please log in.' })
  })

  test('are refused with a made-up token, and the cookie is cleared', async () => {
    const res = await get('/api/auth/me', 'session=made-up')

    expect(res.status).toBe(401)
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
  })

  test('every other API route needs a session too', async () => {
    expect((await get('/api/does-not-exist')).status).toBe(401)

    const cookie = await (async () => {
      repo.addUser({ username: 'kevin', password: PASSWORD })
      return loggedInCookie()
    })()
    expect((await get('/api/does-not-exist', cookie)).status).toBe(404)
  })

  test('/health stays public', async () => {
    expect((await get('/api/health')).status).toBe(200)
  })
})

describe('GET /api/auth/me', () => {
  test('returns the logged in user', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD, displayName: 'Kevin B' })
    const cookie = await loggedInCookie()

    const res = await get('/api/auth/me', cookie)

    expect(res.status).toBe(200)
    const body = await json(res)
    expect(body.user).toMatchObject({ username: 'kevin', displayName: 'Kevin B', role: 'ranger' })
    expect(body.expiresAt).toBe('2026-11-09T00:00:00.000Z')
  })

  test('a session expires after 30 days without use', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })
    const cookie = await loggedInCookie()

    advance(30 * DAY_MS)
    const res = await get('/api/auth/me', cookie)

    expect(res.status).toBe(401)
    expect(repo.sessionsOf(user.id)).toHaveLength(0)
  })

  test('using the app pushes the expiry forward, at most once a day', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD })
    const cookie = await loggedInCookie()

    advance(60 * 60 * 1000)
    const soon = await get('/api/auth/me', cookie)
    expect(soon.headers.get('set-cookie')).toBeNull()
    expect((await json(soon)).expiresAt).toBe('2026-11-09T00:00:00.000Z')

    advance(2 * DAY_MS)
    const later = await get('/api/auth/me', cookie)
    expect(later.headers.get('set-cookie')).toContain(`Max-Age=${30 * 24 * 60 * 60}`)
    expect((await json(later)).expiresAt).toBe('2026-11-11T01:00:00.000Z')

    advance(25 * DAY_MS)
    expect((await get('/api/auth/me', cookie)).status).toBe(200)
  })

  test('deactivating a user ends their session straight away', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })
    const cookie = await loggedInCookie()

    user.isActive = false

    expect((await get('/api/auth/me', cookie)).status).toBe(401)
  })
})

describe('POST /api/auth/logout', () => {
  test('ends the session and clears the cookie', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })
    const cookie = await loggedInCookie()

    const res = await post('/api/auth/logout', {}, cookie)

    expect(res.status).toBe(200)
    expect(res.headers.get('set-cookie')).toContain('Max-Age=0')
    expect(repo.sessionsOf(user.id)).toHaveLength(0)
    expect((await get('/api/auth/me', cookie)).status).toBe(401)
  })

  test('works without a session', async () => {
    expect((await post('/api/auth/logout', {})).status).toBe(200)
  })
})

describe('temporary passwords and POST /api/auth/change-password', () => {
  test('a user with a temporary password can only use /me and change-password', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD, mustChangePassword: true })

    const res = await login('kevin', PASSWORD)
    expect((await json(res)).user.mustChangePassword).toBe(true)
    const cookie = sessionCookie(res)

    expect((await get('/api/auth/me', cookie)).status).toBe(200)
    const other = await get('/api/does-not-exist', cookie)
    expect(other.status).toBe(403)
    expect((await json(other)).error).toBe('password_change_required')
  })

  test('changing the password clears the flag and logs out other devices', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD, mustChangePassword: true })
    const otherDevice = await loggedInCookie()
    const cookie = await loggedInCookie()

    const res = await post(
      '/api/auth/change-password',
      { currentPassword: PASSWORD, newPassword: 'emu creek camp' },
      cookie,
    )

    expect(res.status).toBe(200)
    expect((await json(res)).user.mustChangePassword).toBe(false)
    expect(user.mustChangePassword).toBe(false)

    expect((await get('/api/does-not-exist', cookie)).status).toBe(404)
    expect((await get('/api/auth/me', otherDevice)).status).toBe(401)

    expect((await login('kevin', PASSWORD)).status).toBe(401)
    expect((await login('kevin', 'emu creek camp')).status).toBe(200)
  })

  test('the new password is stored hashed (AC4)', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })
    const cookie = await loggedInCookie()

    await post(
      '/api/auth/change-password',
      { currentPassword: PASSWORD, newPassword: 'emu creek camp' },
      cookie,
    )

    expect(user.passwordHash).not.toContain('emu creek camp')
    expect(user.passwordHash).toMatch(/^\$2[aby]\$12\$/)
  })

  test('the current password must be right', async () => {
    const user = repo.addUser({ username: 'kevin', password: PASSWORD })
    const cookie = await loggedInCookie()

    const res = await post(
      '/api/auth/change-password',
      { currentPassword: 'wrong password', newPassword: 'emu creek camp' },
      cookie,
    )

    expect(res.status).toBe(400)
    expect((await json(res)).error).toBe('wrong_current_password')
    expect(user.failedLoginAttempts).toBe(1)
  })

  test('weak or unchanged passwords are refused with a plain message', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD })
    const cookie = await loggedInCookie()

    const short = await post(
      '/api/auth/change-password',
      { currentPassword: PASSWORD, newPassword: 'emu' },
      cookie,
    )
    expect(short.status).toBe(400)
    expect(await json(short)).toEqual({
      error: 'weak_password',
      message:
        'Your password needs at least 8 characters. Letters, numbers and spaces all count.',
    })

    const same = await post(
      '/api/auth/change-password',
      { currentPassword: PASSWORD, newPassword: PASSWORD },
      cookie,
    )
    expect((await json(same)).error).toBe('same_password')
  })

  test('needs a session', async () => {
    const res = await post('/api/auth/change-password', {
      currentPassword: PASSWORD,
      newPassword: 'emu creek camp',
    })

    expect(res.status).toBe(401)
  })
})

describe('requireRole', () => {
  test('refuses users without one of the roles with 403 (W18DAPPLE-3 AC8)', async () => {
    repo.addUser({ username: 'kevin', password: PASSWORD, role: 'ranger' })
    repo.addUser({ username: 'zoe', password: PASSWORD, role: 'supervisor' })

    const service = createAuthService(repo)
    const roleApp = new Hono<AppEnv>()
      .basePath('/api')
      .route('/auth', new Hono())
      .get('/team', requireAuth(service), requireRole('supervisor', 'administrator'), (c) =>
        c.json({ ok: true }),
      )

    const ranger = await loggedInCookie('kevin')
    const supervisor = await loggedInCookie('zoe')

    const refused = await roleApp.request('/api/team', { headers: { Cookie: ranger } })
    expect(refused.status).toBe(403)
    expect(await json(refused)).toEqual({
      error: 'not_permitted',
      message: 'You are not permitted to do this.',
    })
    const allowed = await roleApp.request('/api/team', { headers: { Cookie: supervisor } })
    expect(allowed.status).toBe(200)
  })
})
