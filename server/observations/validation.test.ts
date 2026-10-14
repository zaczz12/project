import { randomUUID } from 'node:crypto'
import { describe, expect, test } from 'vitest'
import { createObservationBody, missingRequiredFields } from './validation.js'

const now = '2026-10-09T09:30:00+11:00'

describe('createObservationBody', () => {
  test('accepts a draft with only the device fields', () => {
    const result = createObservationBody.safeParse({
      id: randomUUID(),
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    })

    expect(result.success).toBe(true)
    expect(result.data?.staffIds).toEqual([])
    expect(result.data?.data).toEqual({})
    expect(result.data?.createdAt).toBeInstanceOf(Date)
  })

  test('stores blank text as null', () => {
    const result = createObservationBody.parse({
      id: randomUUID(),
      status: 'draft',
      locationName: '   ',
      notes: ' Two pelicans near the weir ',
      createdAt: now,
      updatedAt: now,
    })

    expect(result.locationName).toBeNull()
    expect(result.notes).toBe('Two pelicans near the weir')
  })

  test('preserves valid coordinates', () => {
    const result = createObservationBody.parse({
      id: randomUUID(),
      status: 'draft',
      latitude: -30.1,
      longitude: 148.1,
      createdAt: now,
      updatedAt: now,
    })

    expect(result.latitude).toBe(-30.1)
    expect(result.longitude).toBe(148.1)
  })

  test('rejects coordinates outside valid ranges', () => {
    const result = createObservationBody.safeParse({
      id: randomUUID(),
      status: 'draft',
      latitude: -91,
      longitude: 181,
      createdAt: now,
      updatedAt: now,
    })

    expect(result.success).toBe(false)
  })

  test('rejects an ID that is not a UUID', () => {
    const result = createObservationBody.safeParse({
      id: 'abc',
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    })

    expect(result.success).toBe(false)
  })

  test('rejects times without a timezone', () => {
    const result = createObservationBody.safeParse({
      id: randomUUID(),
      status: 'draft',
      observedAt: '2026-10-09T09:30:00',
      createdAt: now,
      updatedAt: now,
    })

    expect(result.success).toBe(false)
  })
})

describe('missingRequiredFields', () => {
  const complete = {
    categoryId: randomUUID(),
    categoryVersionId: randomUUID(),
    observedAt: new Date(),
    siteId: randomUUID(),
    locationName: null,
    staffIds: [randomUUID()],
  }

  test('returns nothing for a complete observation', () => {
    expect(missingRequiredFields(complete)).toEqual([])
  })

  test('accepts a typed location name instead of a site', () => {
    expect(missingRequiredFields({ ...complete, siteId: null, locationName: 'Old crossing' })).toEqual([])
  })

  test('lists every missing field', () => {
    expect(missingRequiredFields({ staffIds: [] })).toEqual([
      'categoryId',
      'observedAt',
      'staffIds',
      'location',
    ])
  })
})
