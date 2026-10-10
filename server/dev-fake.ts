// Local API with in-memory test accounts and no database. Data resets on restart.
import { serve } from '@hono/node-server'
import { createApp } from './app.js'
import { FakeAuthRepository } from './repositories/auth.repository.fake.js'

const repo = new FakeAuthRepository()

const testAccounts = [
  { username: 'ranger', password: 'brolga river', displayName: 'Test Ranger', role: 'ranger' },
  { username: 'supervisor', password: 'emu creek camp', displayName: 'Test Supervisor', role: 'supervisor' },
  { username: 'admin', password: 'turtle nest site', displayName: 'Test Admin', role: 'administrator' },
  { username: 'newstarter', password: 'temporary pass', displayName: 'New Starter', mustChangePassword: true },
  { username: 'inactive', password: 'brolga river', displayName: 'Inactive User', isActive: false },
] as const

for (const account of testAccounts) repo.addUser({ ...account })

const port = 3000

serve({ fetch: createApp({ authRepository: repo }).fetch, port }, (info) => {
  console.log(`API (in-memory test data, no database) running at http://localhost:${info.port}/api`)
  console.log('Test accounts:')
  for (const a of testAccounts) console.log(`  ${a.username.padEnd(11)} password: "${a.password}"`)
})
