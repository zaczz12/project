import { describe, expect, test } from 'vitest'
import { observationsToCsv, type ExportLookups, type ExportObservation } from './exportCsv'

const lookups: ExportLookups = {
  categoryNames: new Map([['bird-cat', 'Bird Survey']]),
  sites: new Map([['site-1', 'Bird Survey Site 1']]),
  staff: new Map([['u1', 'Kevin B'], ['u2', 'Mia R']]),
}

function observation(overrides: Partial<ExportObservation>): ExportObservation {
  return {
    id: 'obs-1',
    status: 'complete',
    categoryId: 'bird-cat',
    categoryVersionId: 'bird-v1',
    observedAt: '2026-11-12T09:30:00',
    siteId: 'site-1',
    locationName: null,
    locationSource: null,
    notes: null,
    staffIds: ['u1', 'u2'],
    data: {},
    createdBy: 'u1',
    updatedBy: 'u1',
    createdAt: '2026-11-12T09:30:00',
    updatedAt: '2026-11-12T10:00:00',
    version: 1,
    ...overrides,
  }
}

describe('observationsToCsv', () => {
  test('opens correctly in Excel: quotes commas and stops text running as a formula', () => {
    const csv = observationsToCsv([observation({ notes: '=1+1, then "checked"', latitude: -30.0158 })], lookups)

    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain(`"'=1+1, then ""checked"""`)
    expect(csv).toContain(',-30.0158,')
    expect(csv).toContain('"Kevin B, Mia R"')
  })
})
