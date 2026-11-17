import { is } from 'drizzle-orm'
import { getTableConfig, PgTable } from 'drizzle-orm/pg-core'
import { describe, expect, it } from 'vitest'
import * as schema from './schema.js'

describe('database schema', () => {
  it('defines every table with a primary key, and its indexes and constraints', () => {
    const tables = Object.values(schema).filter((value) => is(value, PgTable)) as PgTable[]
    expect(tables.length).toBeGreaterThanOrEqual(11)
    for (const table of tables) {
      const config = getTableConfig(table)
      expect(config.columns.some((column) => column.primary) || config.primaryKeys.length > 0, config.name).toBe(true)
      // Foreign keys are written as functions, so call them to check each points at a real table
      for (const foreignKey of config.foreignKeys) expect(foreignKey.reference().foreignTable).toBeDefined()
    }
  })
})
