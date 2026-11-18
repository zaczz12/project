// Accounts for the Docker demo database, so there is something to log in with and the
// seed data has its owners. The passwords are public, so never run this on a real database.
import { getDb } from '../db/client.js'
import { createUser, findUser } from './create-user.js'

const accounts = [
  { username: 'admin1', displayName: 'Demo Admin', role: 'administrator', password: 'turtle nest site' },
  { username: 'supervisor1', displayName: 'Demo Supervisor', role: 'supervisor', password: 'emu creek camp' },
  { username: 'carlson', displayName: 'Demo Ranger', role: 'ranger', password: 'brolga river' },
] as const

for (const account of accounts) {
  if (await findUser(account.username)) continue
  await createUser({ ...account, mustChangePassword: false })
  console.log(`Created ${account.role} "${account.username}", password "${account.password}"`)
}

await getDb().$client.end()
