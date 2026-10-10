import type { Context } from 'hono'
import { deleteCookie, getCookie, setCookie } from 'hono/cookie'

export const SESSION_COOKIE = 'session'

const COOKIE_PATH = '/api'

function isHttps(c: Context): boolean {
  return new URL(c.req.url).protocol === 'https:'
}

export function getSessionToken(c: Context): string | undefined {
  return getCookie(c, SESSION_COOKIE) || undefined
}

export function setSessionCookie(c: Context, token: string, expiresAt: Date): void {
  setCookie(c, SESSION_COOKIE, token, {
    httpOnly: true,
    // Local development runs over plain http
    secure: isHttps(c),
    sameSite: 'Strict',
    path: COOKIE_PATH,
    maxAge: Math.max(0, Math.floor((expiresAt.getTime() - Date.now()) / 1000)),
  })
}

export function clearSessionCookie(c: Context): void {
  deleteCookie(c, SESSION_COOKIE, { path: COOKIE_PATH, secure: isHttps(c) })
}
