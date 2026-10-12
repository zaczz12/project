// Routes under /api/auth. Errors are { error: <code>, message: <user-facing text> }.
import type { Context } from 'hono'
import { Hono } from 'hono'
import { clearSessionCookie, getSessionToken, setSessionCookie } from '../lib/session-cookie.js'
import { type AppEnv, requireAuth } from '../middleware/auth.js'
import type { AuthService } from '../services/auth.service.js'

const MAX_FIELD_LENGTH = 1024

async function readJsonBody(c: Context): Promise<Record<string, unknown>> {
  try {
    const body: unknown = await c.req.json()
    return body && typeof body === 'object' ? (body as Record<string, unknown>) : {}
  } catch {
    return {}
  }
}

function isFilledString(value: unknown): value is string {
  return typeof value === 'string' && value.trim() !== '' && value.length <= MAX_FIELD_LENGTH
}

function lockedResponse(c: Context, lockedUntil: Date) {
  const seconds = Math.max(1, Math.ceil((lockedUntil.getTime() - Date.now()) / 1000))
  const minutes = Math.ceil(seconds / 60)
  c.header('Retry-After', String(seconds))
  return c.json(
    {
      error: 'account_locked',
      message: `Too many tries. Please wait ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}, or ask your manager to unlock your account.`,
      retryAfterSeconds: seconds,
    },
    429,
  )
}

export function createAuthController(service: AuthService) {
  const routes = new Hono<AppEnv>()

  routes.use('*', async (c, next) => {
    await next()
    c.header('Cache-Control', 'no-store')
  })

  routes.post('/login', async (c) => {
    const { username, password } = await readJsonBody(c)
    if (!isFilledString(username) || !isFilledString(password)) {
      return c.json(
        { error: 'invalid_request', message: 'Please enter your username and password.' },
        400,
      )
    }

    const result = await service.login(username, password)
    if (!result.ok) {
      switch (result.reason) {
        case 'invalid_credentials':
          return c.json(
            { error: 'invalid_credentials', message: 'Incorrect username or password' },
            401,
          )
        case 'account_locked':
          return lockedResponse(c, result.lockedUntil)
        case 'account_inactive':
          return c.json(
            {
              error: 'account_inactive',
              message: 'This account has been turned off. Please talk to your manager.',
            },
            403,
          )
      }
    }

    setSessionCookie(c, result.token, result.expiresAt)
    return c.json({ user: result.user, expiresAt: result.expiresAt.toISOString() })
  })

  routes.post('/logout', async (c) => {
    const token = getSessionToken(c)
    if (token) await service.logout(token)
    clearSessionCookie(c)
    return c.json({ ok: true })
  })

  routes.get('/me', requireAuth(service, { allowPasswordChangeRequired: true }), (c) => {
    const { user, expiresAt } = c.get('auth')
    return c.json({ user, expiresAt: expiresAt.toISOString() })
  })

  routes.post(
    '/change-password',
    requireAuth(service, { allowPasswordChangeRequired: true }),
    async (c) => {
      const { currentPassword, newPassword } = await readJsonBody(c)
      if (!isFilledString(currentPassword) || typeof newPassword !== 'string') {
        return c.json(
          {
            error: 'invalid_request',
            message: 'Please enter your current password and a new password.',
          },
          400,
        )
      }

      const result = await service.changePassword(c.get('auth'), currentPassword, newPassword)
      if (!result.ok) {
        switch (result.reason) {
          case 'wrong_current_password':
            return c.json(
              { error: 'wrong_current_password', message: 'Your current password is not right.' },
              400,
            )
          case 'account_locked':
            return lockedResponse(c, result.lockedUntil)
          case 'weak_password':
            return c.json({ error: 'weak_password', message: result.message }, 400)
          case 'same_password':
            return c.json(
              {
                error: 'same_password',
                message: 'Your new password must be different from your current one.',
              },
              400,
            )
        }
      }

      return c.json({ user: result.user })
    },
  )

  return routes
}
