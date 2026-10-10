import { describe, expect, test } from 'vitest'
import { findPasswordProblem, hashPassword, verifyPassword } from './password.js'

describe('findPasswordProblem', () => {
  test('accepts a few words with spaces', () => {
    expect(findPasswordProblem('brolga river', 'kevin')).toBeNull()
    expect(findPasswordProblem('emu creek camp 2026', 'kevin')).toBeNull()
  })

  test('needs at least 8 characters', () => {
    expect(findPasswordProblem('emu1234', 'kevin')).toBe('too_short')
    expect(findPasswordProblem('emu12345', 'kevin')).toBeNull()
  })

  test('refuses passwords bcrypt would cut short', () => {
    expect(findPasswordProblem('a'.repeat(60) + ' long words', 'kevin')).toBeNull()
    expect(findPasswordProblem('word '.repeat(15), 'kevin')).toBe('too_long')
  })

  test('refuses very common passwords, ignoring case', () => {
    expect(findPasswordProblem('Password1', 'kevin')).toBe('too_common')
    expect(findPasswordProblem('12345678', 'kevin')).toBe('too_common')
    expect(findPasswordProblem('zzzzzzzzzz', 'kevin')).toBe('too_common')
  })

  test('refuses the username as the password', () => {
    expect(findPasswordProblem('KevinBrown', 'kevinbrown')).toBe('same_as_username')
  })
})

describe('hashPassword', () => {
  test('hashes with bcrypt and verifies', async () => {
    const hash = await hashPassword('brolga river')

    expect(hash).toMatch(/^\$2[aby]\$12\$/)
    expect(await verifyPassword('brolga river', hash)).toBe(true)
    expect(await verifyPassword('brolga creek', hash)).toBe(false)
  })
})
