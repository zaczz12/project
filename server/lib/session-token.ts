import { createHash, randomBytes } from 'node:crypto'

export function generateSessionToken(): string {
  return randomBytes(32).toString('base64url')
}

// SHA-256 is sufficient because the token is high-entropy
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}
