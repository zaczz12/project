import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'

// Created on first use so the app can be imported (e.g. by tests and CI) without a database.
let db: ReturnType<typeof drizzle> | undefined

export function getDb() {
  if (!db) {
    const url = process.env.DATABASE_URL
    if (!url) {
      throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.')
    }
    // prepare: false is required by Supabase's transaction pooler
    db = drizzle(postgres(url, { prepare: false }))
  }
  return db
}
