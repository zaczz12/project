import { hashPassword, verifyPassword } from '../lib/password.js'
import { describe, expect, test, vi } from 'vitest'
import { createSignupController } from './signup.controller.js'
import * as database from '../db/client.js'

const valid = { displayName: ' River Ranger ', username: 'River_Ranger', email: 'RIVER@example.com', password: 'a long river password' }
function request(body: unknown) {
  return { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
}
describe('signup', () => {
  test('persists a bcrypt password that the login verifier accepts', async () => {
    const values = vi.fn().mockReturnValue({ returning: async () => [{ id: 'new-user', username: 'river_ranger', displayName: 'River Ranger', role: 'ranger' }] })
    const db = vi.spyOn(database, 'getDb').mockReturnValue({ insert: () => ({ values }) } as unknown as ReturnType<typeof database.getDb>)
    try {
      const response = await createSignupController().request('/signup', request(valid))
      expect(response.status).toBe(201)
      const stored = values.mock.calls[0][0]
      expect(stored.passwordHash).toMatch(/^\$2[aby]\$12\$/)
      expect(await verifyPassword(valid.password, stored.passwordHash)).toBe(true)
      expect(stored.role).toBe('ranger')
      expect(await response.text()).not.toContain(stored.passwordHash)
    } finally {
      db.mockRestore()
    }
  })
  test('rejects passwords beyond the bcrypt byte limit', async () => {
    const createUser = vi.fn()
    const response = await createSignupController(createUser).request('/signup', request({ ...valid, password: 'é'.repeat(37) }))
    expect(response.status).toBe(400)
    expect(createUser).not.toHaveBeenCalled()
  })
  test('normalizes input and returns only public user details', async () => {
    const user = { id: 'user-id', username: 'river_ranger', displayName: 'River Ranger', role: 'ranger' }
    const createUser = vi.fn().mockResolvedValue(user)
    const response = await createSignupController(createUser).request('/signup', request({ ...valid, role: 'administrator' }))
    expect(response.status).toBe(201)
    expect(createUser).toHaveBeenCalledWith({ ...valid, displayName: 'River Ranger', username: 'river_ranger', email: 'river@example.com' })
    expect(await response.json()).toEqual({ user })
  })
  test('rejects invalid fields before accessing the database', async () => {
    const createUser = vi.fn()
    const response = await createSignupController(createUser).request('/signup', request({ displayName: '', username: 'a!', email: 'bad', password: 'short' }))
    expect(response.status).toBe(400)
    const result = await response.json() as { errors: Record<string, string> }
    expect(Object.keys(result.errors)).toEqual(['displayName', 'username', 'email', 'password'])
    expect(createUser).not.toHaveBeenCalled()
  })
  test('allows accounts without email', async () => {
    const createUser = vi.fn().mockResolvedValue({ id: '1' })
    expect((await createSignupController(createUser).request('/signup', request({ ...valid, email: '' }))).status).toBe(201)
    expect(createUser.mock.calls[0][0].email).toBeNull()
  })
  test('handles malformed JSON and oversized bodies', async () => {
    const app = createSignupController(vi.fn())
    expect((await app.request('/signup', { method: 'POST', body: '{' })).status).toBe(400)
    expect((await app.request('/signup', request(null))).status).toBe(400)
    expect((await app.request('/signup', request({ ...valid, password: 'x'.repeat(9000) }))).status).toBe(413)
  })
  test('handles duplicate accounts including wrapped database errors', async () => {
    const error = new Error('Query failed', { cause: { code: '23505' } })
    const response = await createSignupController(vi.fn().mockRejectedValue(error)).request('/signup', request(valid))
    expect(response.status).toBe(409)
  })
  test('does not expose database errors', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      const response = await createSignupController(vi.fn().mockRejectedValue(new Error('secret connection details'))).request('/signup', request(valid))
      expect(response.status).toBe(503)
      expect(await response.text()).not.toContain('secret')
    } finally { log.mockRestore() }
  })
  test('uses the same bcrypt hashes as login and the user creation script', async () => {
    const first = await hashPassword(valid.password)
    const second = await hashPassword(valid.password)
    expect(first).not.toBe(second)
    expect(first).toMatch(/^\$2[aby]\$12\$/)
    expect(await verifyPassword(valid.password, first)).toBe(true)
    expect(await verifyPassword('wrong password', first)).toBe(false)
    expect(first).not.toContain(valid.password)
  })
})

