// npm run user:create
// Creates a user, or resets the password of an existing one, with the password
// properly hashed. Use this instead of typing into password_hash in Supabase.
import { createInterface } from 'node:readline/promises'
import { pathToFileURL } from 'node:url'
import { eq, sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { users } from '../db/schema.js'
import { findPasswordProblem, hashPassword, PASSWORD_PROBLEM_MESSAGES } from '../lib/password.js'

const ROLES = ['ranger', 'supervisor', 'administrator'] as const
type Role = (typeof ROLES)[number]

export type NewUser = {
  username: string
  displayName: string
  role: Role
  password: string
  mustChangePassword: boolean
}

export async function findUser(username: string) {
  const [user] = await getDb()
    .select({ id: users.id, username: users.username })
    .from(users)
    .where(sql`lower(${users.username}) = lower(${username})`)
    .limit(1)
  return user
}

export async function createUser(input: NewUser) {
  const [user] = await getDb()
    .insert(users)
    .values({
      username: input.username,
      displayName: input.displayName,
      role: input.role,
      passwordHash: await hashPassword(input.password),
      mustChangePassword: input.mustChangePassword,
    })
    .returning({ id: users.id })
  return user
}

export async function resetPassword(id: string, password: string, mustChangePassword: boolean) {
  await getDb()
    .update(users)
    .set({ passwordHash: await hashPassword(password), mustChangePassword })
    .where(eq(users.id, id))
}

async function ask(question: string): Promise<string> {
  const rl = createInterface({ input: process.stdin, output: process.stdout })
  try {
    return (await rl.question(question)).trim()
  } finally {
    rl.close()
  }
}

// Shows * for each character, so the password is not left on screen
function askHidden(question: string): Promise<string> {
  return new Promise((resolve) => {
    const stdin = process.stdin
    process.stdout.write(question)
    stdin.setRawMode?.(true)
    stdin.resume()
    stdin.setEncoding('utf8')
    let value = ''
    const onData = (chunk: string) => {
      for (const ch of chunk) {
        if (ch === '\r' || ch === '\n') {
          stdin.setRawMode?.(false)
          stdin.pause()
          stdin.off('data', onData)
          process.stdout.write('\n')
          resolve(value)
          return
        }
        if (ch === '\u0003') process.exit(130)
        if (ch === '\u007f' || ch === '\b') {
          if (value) process.stdout.write('\b \b')
          value = value.slice(0, -1)
        } else {
          value += ch
          process.stdout.write('*')
        }
      }
    }
    stdin.on('data', onData)
  })
}

async function askYesNo(question: string): Promise<boolean> {
  return (await ask(`${question} (y/N) `)).toLowerCase().startsWith('y')
}

async function askPassword(username: string): Promise<string> {
  for (;;) {
    const password = await askHidden('Password: ')
    const problem = findPasswordProblem(password, username)
    if (problem) {
      console.log(PASSWORD_PROBLEM_MESSAGES[problem])
      continue
    }
    if ((await askHidden('Type the password again: ')) === password) return password
    console.log('The passwords do not match. Try again.')
  }
}

async function main() {
  const username = await ask('Username: ')
  if (!username) throw new Error('A username is required.')

  const existing = await findUser(username)
  if (existing) {
    if (!(await askYesNo(`"${existing.username}" already exists. Reset their password?`))) return
    const password = await askPassword(existing.username)
    const mustChange = await askYesNo('Make them choose a new password when they next log in?')
    await resetPassword(existing.id, password, mustChange)
    console.log(`Password reset for "${existing.username}".`)
    return
  }

  const displayName = (await ask(`Display name [${username}]: `)) || username
  let role: Role | undefined
  while (!role) {
    const answer = ((await ask(`Role (${ROLES.join('/')}) [ranger]: `)) || 'ranger').toLowerCase()
    role = ROLES.find((r) => r === answer)
    if (!role) console.log(`Please type one of: ${ROLES.join(', ')}`)
  }
  const password = await askPassword(username)
  const mustChangePassword = await askYesNo('Make them choose a new password when they first log in?')

  await createUser({ username, displayName, role, password, mustChangePassword })
  console.log(`Created ${role} "${username}".`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main()
    .catch((err) => {
      console.error(err instanceof Error ? err.message : err)
      process.exitCode = 1
    })
    .finally(() => getDb().$client.end())
}
