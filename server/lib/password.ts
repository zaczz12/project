// bcryptjs (pure JS) avoids native builds on Vercel
import bcrypt from 'bcryptjs'

export const BCRYPT_COST = 12

export const PASSWORD_MIN_LENGTH = 8
// bcrypt ignores anything past 72 bytes
export const PASSWORD_MAX_BYTES = 72

// Compared against for unknown usernames so response time does not reveal which exist
const DUMMY_HASH = '$2b$12$vsAtATBfZ7NbPQr2.kKzXOsLq2tWPEmdyFCKboDKAEFON3hNEDixG'

export function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_COST)
}

export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return bcrypt.compare(password, passwordHash)
}

export async function verifyAgainstDummyHash(password: string): Promise<void> {
  await bcrypt.compare(password, DUMMY_HASH)
}

const COMMON_PASSWORDS = new Set([
  '12345678',
  '123456789',
  '1234567890',
  '11111111',
  '00000000',
  '87654321',
  '12341234',
  'password',
  'password1',
  'password12',
  'password123',
  'passw0rd',
  'p@ssw0rd',
  'qwertyui',
  'qwerty123',
  'qwertyuiop',
  'asdfghjk',
  'abcd1234',
  'abc12345',
  'iloveyou',
  'letmein1',
  'welcome1',
  'welcome123',
  'changeme',
  'sunshine',
  'football',
  'baseball',
  'princess',
  'superman',
  'trustno1',
  'whatever',
  'aaaaaaaa',
  'ranger123',
  'rangers1',
  'walgett1',
])

export type PasswordProblem = 'too_short' | 'too_long' | 'too_common' | 'same_as_username'

export const PASSWORD_PROBLEM_MESSAGES: Record<PasswordProblem, string> = {
  too_short: `Your password needs at least ${PASSWORD_MIN_LENGTH} characters. Letters, numbers and spaces all count.`,
  too_long: 'Your password is too long. Please choose a shorter one.',
  too_common:
    'That password is too easy to guess. Try two or three words together, like a place and an animal.',
  same_as_username: 'Your password cannot be the same as your username.',
}

// No composition rules (capitals, symbols), per NIST SP 800-63B
export function findPasswordProblem(password: string, username: string): PasswordProblem | null {
  if ([...password].length < PASSWORD_MIN_LENGTH) return 'too_short'
  if (Buffer.byteLength(password, 'utf8') > PASSWORD_MAX_BYTES) return 'too_long'

  const lower = password.toLowerCase()
  if (lower.trim() === username.trim().toLowerCase()) return 'same_as_username'
  if (COMMON_PASSWORDS.has(lower) || /^(.)\1+$/.test(password)) return 'too_common'

  return null
}
