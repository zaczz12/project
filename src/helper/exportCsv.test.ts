import { describe, expect, test } from 'vitest'
import { observationsToCsv, type ExportLookups, type ExportObservation } from './exportCsv'
import type { ActivityCategory } from '../types/observation'

const birdSurvey: ActivityCategory = {
  id: 'bird-cat',
  name: 'Bird Survey',
  description: null,
  isBuiltIn: true,
  categoryVersionId: 'bird-v1',
  version: 1,
  fields: [
    {
      key: 'birds',
      label: 'Birds',
      type: 'group',
      repeatable: true,
      fields: [
        { key: 'species', label: 'Species', type: 'species' },
        { key: 'count', label: 'Number observed', type: 'number' },
        { key: 'waterbird', label: 'Waterbird?', type: 'boolean' },
      ],
    },
  ],
}

const turtleSurvey: ActivityCategory = {
  id: 'turtle-cat',
  name: 'Turtle Survey',
  description: null,
  isBuiltIn: false,
  categoryVersionId: 'turtle-v1',
  version: 1,
  fields: [
    { key: 'weightG', label: 'Weight', type: 'number', unit: 'g' },
    { key: 'status', label: 'Status', type: 'select', options: [{ value: 'alive', label: 'Alive' }] },
  ],
}

const lookups: ExportLookups = {
  categoryNames: new Map([['bird-cat', 'Bird Survey'], ['turtle-cat', 'Turtle Survey']]),
  versions: new Map([['bird-v1', birdSurvey], ['turtle-v1', turtleSurvey]]),
  sites: new Map([['site-1', 'Bird Survey Site 1']]),
  staff: new Map([['u1', 'Kevin B'], ['u2', 'Mia R']]),
  species: [
    { id: 'brolga', group: 'bird', commonName: 'Brolga', scientificName: 'Grus rubicunda' },
    { id: 'emu', group: 'bird', commonName: 'Emu', scientificName: null },
  ],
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

// Splits the CSV into rows of cells. Good enough for these tests, which have no commas inside quotes.
function table(csv: string) {
  return csv.replace('\uFEFF', '').trim().split('\r\n').map((line) => line.split(','))
}

describe('observationsToCsv', () => {
  test('gives each bird in a survey its own row, with readable values', () => {
    const csv = observationsToCsv([
      observation({ data: { birds: [{ species: 'brolga', count: 3, waterbird: true }, { species: 'emu', count: 1, waterbird: false }] } }),
    ], lookups)

    const [header, ...rows] = table(csv)
    expect(header.slice(-3)).toEqual(['Species', 'Number observed', 'Waterbird?'])
    expect(rows).toHaveLength(2)
    expect(rows[0].slice(-3)).toEqual(['Brolga (Grus rubicunda)', '3', 'Yes'])
    expect(rows[1].slice(-3)).toEqual(['Emu', '1', 'No'])
    expect(rows[0].slice(1, 6)).toEqual(['Bird Survey', 'Complete', '2026-11-12', '09:30', 'Bird Survey Site 1'])
  })

  test('uses field labels for custom activities and leaves other activities blank', () => {
    const csv = observationsToCsv([
      observation({ id: 'bird', data: { birds: [{ species: 'emu', count: 2 }] } }),
      observation({ id: 'turtle', categoryId: 'turtle-cat', categoryVersionId: 'turtle-v1', data: { weightG: 850, status: 'alive' } }),
    ], lookups)

    const [header, bird, turtle] = table(csv)
    expect(header.slice(-5)).toEqual(['Species', 'Number observed', 'Waterbird?', 'Weight (g)', 'Status'])
    expect(bird.slice(-2)).toEqual(['', ''])
    expect(turtle.slice(-5)).toEqual(['', '', '', '850', 'Alive'])
  })

  test('opens correctly in Excel: quotes commas and stops text running as a formula', () => {
    const csv = observationsToCsv([observation({ notes: '=1+1, then "checked"', latitude: -30.0158 })], lookups)

    expect(csv.startsWith('\uFEFF')).toBe(true)
    expect(csv).toContain(`"'=1+1, then ""checked"""`)
    expect(csv).toContain(',-30.0158,')
    expect(csv).toContain('"Kevin B, Mia R"')
  })

  test.each(['=', '+', '-', '@'])('treats notes starting with %s as text, not a formula', (start) => {
    const [, row] = table(observationsToCsv([observation({ notes: `${start}cmd`, staffIds: ['u1'] })], lookups))

    expect(row[11]).toBe(`'${start}cmd`)
  })

  test('labels drafts and records still waiting to upload', () => {
    const [, draft, pending] = table(observationsToCsv([
      observation({ id: 'draft', status: 'draft', staffIds: ['u1'] }),
      observation({ id: 'pending', syncStatus: 'pending', staffIds: ['u1'] }),
    ], lookups))

    expect([draft[2], draft[14]]).toEqual(['Draft', 'Synced'])
    expect([pending[2], pending[14]]).toEqual(['Complete', 'Pending'])
  })

  test('an empty selection gives only the column headers', () => {
    const rows = table(observationsToCsv([], lookups))

    expect(rows).toHaveLength(1)
    expect(rows[0][0]).toBe('Observation ID')
  })
})
