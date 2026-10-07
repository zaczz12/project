import { defineConfig } from 'drizzle-kit'

// Load .env if it exists. Generating migrations works without it; applying them needs it.
try {
  process.loadEnvFile('.env')
} catch {
  // no .env file
}

export default defineConfig({
  dialect: 'postgresql',
  schema: './server/db/schema.ts',
  out: './server/db/migrations',
  casing: 'snake_case',
  dbCredentials: {
    // Session pooler (port 5432). Migrations need a normal connection, not the transaction pooler.
    url: process.env.MIGRATION_DATABASE_URL ?? '',
  },
})
