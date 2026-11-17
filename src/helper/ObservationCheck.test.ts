import { describe, expect, test } from 'vitest'
import { validateActivityFields, validateObservation, validateOnlineSpeciesEntries } from './ObservationCheck'
import type { FieldDefinition, ObservationForm, SpeciesOption } from '../types/observation'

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

const form: ObservationForm = {
  categoryId: 'cat', categoryVersionId: 'ver', observedAt: '2026-11-01T09:00', staffIds: ['staff'],
  siteId: 'site', locationName: '', source: null, notes: '', data: {},
}

describe('validateObservation', () => {
  test('accepts a complete observation and lists everything that is missing or out of range', () => {
    expect(validateObservation(form)).toBeNull()
    expect(validateObservation({
      ...form, categoryId: null, observedAt: 'not a date', staffIds: [], siteId: null, latitude: 95, longitude: -181,
    })).toBe([
      'Select an activity category.',
      'Enter a valid date and time.',
      'Select at least one staff member.',
      'Choose a monitoring site or enter a location name.',
      'Latitude must be within the range of -90 and 90.',
      'Longitude must be within the range of -180 and 180.',
    ].join('\n'))
  })
})

describe('validateActivityFields rules', () => {
  const fields: FieldDefinition[] = [
    { key: 'kind', label: 'Kind', type: 'select', options: [{ value: 'a', label: 'A' }], required: true },
    { key: 'cause', label: 'Cause', type: 'text', requiredWhen: { field: 'kind', equals: 'a' } },
    { key: 'length', label: 'Length', type: 'number', min: 1, max: 10 },
    { key: 'photo', label: 'Photo', type: 'photo', required: true },
    { key: 'items', label: 'Items', type: 'group', fields: [{ key: 'name', label: 'Name', type: 'text', required: true }] },
  ]

  test('checks required, conditionally required, range, select, photo and group entries', () => {
    expect(validateActivityFields(fields, { kind: 'zzz', length: 11, items: ['oops'] })).toBe([
      'Choose an option for Kind.',
      'Length must be no more than 10.',
      'Enter Photo.',
      'Items entry 1 is not valid.',
    ].join('\n'))
    expect(validateActivityFields(fields, { kind: 'a', length: 'x', items: [{}] }, new Set(['photo']))).toBe([
      'Enter Cause.',
      'Enter a valid number for Length.',
      'Items entry 1: Enter Name.',
    ].join('\n'))
    expect(validateActivityFields(fields, { kind: 'a', cause: 'x', length: 5, photo: 'data:image/jpeg;base64,AA', items: [{ name: 'n' }] })).toBeNull()
  })
})

describe('validateOnlineSpeciesEntries', () => {
  const species = [{ id: 's1', group: 'bird', commonName: 'Galah', scientificName: 'Eolophus roseicapilla' }] as SpeciesOption[]
  const fields: FieldDefinition[] = [
    { key: 'main', label: 'Species', type: 'species' },
    { key: 'birds', label: 'Birds', type: 'group', fields: [{ key: 'species', label: 'Species', type: 'species' }] },
  ]

  test('accepts an ID, common name or scientific name, and reports unknown species inside groups', () => {
    expect(validateOnlineSpeciesEntries(fields, { main: 'galah', birds: [{ species: 'Eolophus roseicapilla' }, { species: 's1' }] }, species)).toBeNull()
    expect(validateOnlineSpeciesEntries(fields, { main: 'Dodo', birds: [{ species: 'Moa' }, null] }, species)).toBe([
      "Species must be an existing species. Add the species if it doesn't exist.",
      "Birds entry 1: Species must be an existing species. Add the species if it doesn't exist.",
    ].join('\n'))
  })
})
