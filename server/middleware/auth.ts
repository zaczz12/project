import { createMiddleware } from 'hono/factory'
import { clearSessionCookie, getSessionToken, setSessionCookie } from '../lib/session-cookie.js'
import type { AuthContext, AuthService, UserRole } from '../services/auth.service.js'

export type AppEnv = {
  Variables: {
    auth: AuthContext
  }
}

export type RequireAuthOptions = {
  // Only for /auth/me and /auth/change-password
  allowPasswordChangeRequired?: boolean
}

export function requireAuth(service: AuthService, options: RequireAuthOptions = {}) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const token = getSessionToken(c)
    const auth = token ? await service.authenticate(token) : null

    if (!token || !auth) {
      if (token) clearSessionCookie(c)
      return c.json({ error: 'not_authenticated', message: 'Please log in.' }, 401)
    }

    if (auth.renewed) setSessionCookie(c, token, auth.expiresAt)

    if (auth.user.mustChangePassword && !options.allowPasswordChangeRequired) {
      return c.json(
        { error: 'password_change_required', message: 'Please choose a new password first.' },
        403,
      )
    }

    c.set('auth', { user: auth.user, sessionId: auth.sessionId, expiresAt: auth.expiresAt })
    await next()
  })
}

// Use after requireAuth
export function requireRole(...roles: UserRole[]) {
  return createMiddleware<AppEnv>(async (c, next) => {
    if (!roles.includes(c.get('auth').user.role)) {
      return c.json({ error: 'not_permitted', message: 'You are not permitted to do this.' }, 403)
    }
    await next()
  })
}
