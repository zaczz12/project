import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema.js'

function createDb(url: string) {
  // prepare: false is required by Supabase's transaction pooler
  return drizzle(postgres(url, { prepare: false }), { schema, casing: 'snake_case' })
}

// Created on first use so the app can be imported (e.g. by tests and CI) without a database.
let db: ReturnType<typeof createDb> | undefined

export function getDb() {
  if (!db) {
    const url = process.env.DATABASE_URL
    if (!url) {
      throw new Error('DATABASE_URL is not set. Copy .env.example to .env and fill it in.')
    }
    db = createDb(url)
  }
  return db
}
