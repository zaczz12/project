import { describe, expect, test } from 'vitest'
import { validateActivityFields } from './ObservationCheck'
import type { FieldDefinition } from '../types/observation'

describe('validateActivityFields', () => {
  test('Shows all bird species related errors', () => {
    const fields: FieldDefinition[] = [{
      key: 'birds',
      label: 'Birds',
      type: 'group',
      repeatable: true,
      fields: [
        { key: 'species', label: 'Species', type: 'species' },
        { key: 'count', label: 'Number observed', type: 'number', min: 0 },
      ],
    }]

    expect(validateActivityFields(fields, {
      birds: [{ species: 'galah', count: 0 }, { species: 'emu', count: -1 }],
    })).toBe([
      'Birds entry 1: Number observed must be at least 1.',
      'Birds entry 2: Number observed must be at least 1.',
    ].join('\n'))
  })
})
