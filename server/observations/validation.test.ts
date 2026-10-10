import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { createObservationBody } from './validation.js'

const now = '2026-10-09T09:30:00+11:00'

function body(overrides: Record<string, unknown> = {}) {
  return {
    id: randomUUID(),
    status: 'draft',
    categoryId: randomUUID(),
    categoryVersionId: randomUUID(),
    createdAt: now,
    updatedAt: now,
    ...overrides,
  }
}

describe('createObservationBody', () => {
  test('fills in defaults for staff and data', () => {
    const result = createObservationBody.safeParse(body())

    expect(result.success).toBe(true)
    expect(result.data?.staffIds).toEqual([])
    expect(result.data?.data).toEqual({})
    expect(result.data?.createdAt).toBeInstanceOf(Date)
  })

  test('stores blank text as null', () => {
    const result = createObservationBody.parse(body({ locationName: '   ', notes: ' Two pelicans near the weir ' }))

    expect(result.locationName).toBeNull()
    expect(result.notes).toBe('Two pelicans near the weir')
  })

  test('rejects an ID that is not a UUID', () => {
    const result = createObservationBody.safeParse(body({ id: 'abc' }))

    expect(result.success).toBe(false)
  })

  test('rejects times without a timezone', () => {
    const result = createObservationBody.safeParse(body({ observedAt: '2026-10-09T09:30:00' }))

    expect(result.success).toBe(false)
  })
})
