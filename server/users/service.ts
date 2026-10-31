// Staff account management for administrators (W18DAPPLE-3).
import { badRequest, conflict, notFound } from '../errors.js'
import { findPasswordProblem, hashPassword, PASSWORD_PROBLEM_MESSAGES } from '../lib/password.js'
import type { UserRepository, UserRow } from './repository.js'
import type { CreateUserInput, SetPasswordInput, UpdateUserInput } from './validation.js'

// What the user management screen sees. Never includes the password hash.
export type ManagedUser = Pick<
  UserRow,
  'id' | 'username' | 'displayName' | 'email' | 'role' | 'isActive' | 'mustChangePassword' | 'createdAt'
>

export function toManagedUser(user: UserRow): ManagedUser {
  const { id, username, displayName, email, role, isActive, mustChangePassword, createdAt } = user
  return { id, username, displayName, email, role, isActive, mustChangePassword, createdAt }
}

export class UserService {
  private readonly repo: UserRepository

  constructor(repo: UserRepository) {
    this.repo = repo
  }

  async list() {
    return (await this.repo.list()).map(toManagedUser)
  }

  async create(input: CreateUserInput) {
    this.checkPassword(input.password, input.username)
    if (await this.repo.findByUsername(input.username)) {
      throw conflict('username_taken', 'That username is already taken.')
    }

    try {
      const user = await this.repo.insert({
        username: input.username,
        displayName: input.displayName,
        email: input.email ?? null,
        role: input.role,
        passwordHash: await hashPassword(input.password),
        mustChangePassword: input.temporary,
      })
      return toManagedUser(user)
    } catch (err) {
      // Unique indexes on username and email catch races and duplicate emails
      if (isUniqueViolation(err)) {
        throw conflict('username_taken', 'That username or email is already in use.')
      }
      throw err
    }
  }

  async update(adminId: string, id: string, input: UpdateUserInput) {
    const user = await this.find(id)

    // Stops an administrator locking themselves out
    if (id === adminId && (input.isActive === false || (input.role && input.role !== 'administrator'))) {
      throw badRequest('cannot_change_own_account', 'You cannot deactivate your own account or remove your own administrator role.')
    }

    const updated = await this.repo.update(user.id, input)
    if (input.isActive === false) await this.repo.deleteSessions(user.id)
    return toManagedUser(updated)
  }

  // Sets a new password, e.g. when a Ranger forgets theirs. Logs them out everywhere.
  async setPassword(id: string, input: SetPasswordInput) {
    const user = await this.find(id)
    this.checkPassword(input.password, user.username)

    const updated = await this.repo.update(user.id, {
      passwordHash: await hashPassword(input.password),
      mustChangePassword: input.temporary,
    })
    await this.repo.deleteSessions(user.id)
    return toManagedUser(updated)
  }

  private async find(id: string) {
    const user = await this.repo.findById(id)
    if (!user) throw notFound('This user could not be found.')
    return user
  }

  private checkPassword(password: string, username: string) {
    const problem = findPasswordProblem(password, username)
    if (problem) throw badRequest('weak_password', PASSWORD_PROBLEM_MESSAGES[problem])
  }
}

function isUniqueViolation(err: unknown) {
  const cause = err instanceof Error && err.cause ? err.cause : err
  return typeof cause === 'object' && cause !== null && 'code' in cause && cause.code === '23505'
}
