import { Hono } from 'hono'
import { bodyLimit } from 'hono/body-limit'
import { getDb } from '../db/client.js'
import { users } from '../db/schema.js'
import { findPasswordProblem, hashPassword, PASSWORD_PROBLEM_MESSAGES } from '../lib/password.js'

export type SignupInput = {
  displayName: string
  username: string
  email: string | null
  password: string
}
type PublicUser = { id: string; username: string; displayName: string; role: string }
type CreateUser = (input: SignupInput) => Promise<PublicUser>

async function persistUser(input: SignupInput): Promise<PublicUser> {
  const [user] = await getDb().insert(users).values({
    username: input.username,
    displayName: input.displayName,
    email: input.email,
    passwordHash: await hashPassword(input.password),
    role: 'ranger',
    mustChangePassword: false,
  }).returning({ id: users.id, username: users.username, displayName: users.displayName, role: users.role })
  return user
}

export function createSignupController(createUser: CreateUser = persistUser) {
  const controller = new Hono()
  controller.use('*', bodyLimit({ maxSize: 8192, onError: (c) => c.json({ message: 'Request is too large.' }, 413) }))
  controller.post('/signup', async (c) => {
    let body: Record<string, unknown>
    try {
      const value: unknown = await c.req.json()
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid body')
      body = value as Record<string, unknown>
    } catch {
      return c.json({ message: 'Send a valid JSON signup form.' }, 400)
    }
    const displayName = typeof body.displayName === 'string' ? body.displayName.trim() : ''
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : ''
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''
    const password = typeof body.password === 'string' ? body.password : ''
    const errors: Record<string, string> = {}
    if (!displayName || displayName.length > 100) errors.displayName = 'Enter your name (up to 100 characters).'
    if (!/^[a-z0-9_]{3,30}$/.test(username)) errors.username = 'Use 3–30 letters, numbers or underscores.'
    if ((body.email != null && typeof body.email !== 'string') || (email && (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)))) errors.email = 'Enter a valid email address, or leave it blank.'
    const passwordProblem = findPasswordProblem(password, username)
    if (passwordProblem) errors.password = PASSWORD_PROBLEM_MESSAGES[passwordProblem]
    if (Object.keys(errors).length) return c.json({ message: 'Check the highlighted fields.', errors }, 400)
    try {
      const user = await createUser({ displayName, username, email: email || null, password })
      return c.json({ user }, 201)
    } catch (error) {
      // Drizzle wraps PostgreSQL errors in `cause`. Unique indexes handle races.
      const cause = error instanceof Error && error.cause ? error.cause : error
      if (typeof cause === 'object' && cause !== null && 'code' in cause && cause.code === '23505') {
        return c.json({ message: 'That username or email is already registered. Please use another.' }, 409)
      }
      console.error('Signup failed')
      return c.json({ message: 'Unable to create your account right now. Please try again later.' }, 503)
    }
  })
  return controller
}
