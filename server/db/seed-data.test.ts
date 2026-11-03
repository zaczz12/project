import { describe, expect, test } from 'vitest'
import {
  SEED_CATEGORIES,
  SEED_OBSERVATIONS,
  SEED_SITES,
  SEED_SPECIES,
} from './seed-data.js'
import type { FieldDefinition } from '../../src/types/observation.js'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

function duplicates(values: string[]) {
  return values.filter((value, i) => values.indexOf(value) !== i)
}

// Checks one level of a form and any groups inside it
function fieldProblems(fields: FieldDefinition[], path: string): string[] {
  const problems = duplicates(fields.map((f) => f.key)).map((key) => `${path}: duplicate key ${key}`)
  for (const field of fields) {
    const at = `${path}.${field.key}`
    if (field.type === 'select') {
      if (!field.options?.length) problems.push(`${at}: select has no options`)
      else problems.push(...duplicates(field.options.map((o) => o.value)).map((v) => `${at}: duplicate option ${v}`))
    }
    if (field.type === 'species' && !field.speciesGroup) problems.push(`${at}: species field has no speciesGroup`)
    if (field.type === 'group') {
      if (!field.fields?.length) problems.push(`${at}: group has no fields`)
      else problems.push(...fieldProblems(field.fields, at))
    }
    if (field.requiredWhen) {
      const other = fields.find((f) => f.key === field.requiredWhen?.field)
      if (!other?.options?.some((o) => o.value === field.requiredWhen?.equals)) {
        problems.push(`${at}: requiredWhen points at a missing field or option`)
      }
    }
  }
  return problems
}

// Checks sample values against the form they were recorded with
function valueProblems(fields: FieldDefinition[], data: Record<string, unknown>, path: string): string[] {
  const problems = Object.keys(data)
    .filter((key) => !fields.some((f) => f.key === key))
    .map((key) => `${path}: ${key} is not a field in this form`)

  for (const field of fields) {
    const value = data[field.key]
    const at = `${path}.${field.key}`
    if (value === undefined) {
      if (field.required) problems.push(`${at}: required but missing`)
      continue
    }
    if (field.type === 'select' && !field.options?.some((o) => o.value === value)) {
      problems.push(`${at}: ${String(value)} is not an option`)
    }
    if (field.type === 'species') {
      const match = SEED_SPECIES.find((s) => s.id === value)
      if (match?.group !== field.speciesGroup) problems.push(`${at}: not a ${field.speciesGroup} species`)
    }
    if (field.type === 'number' && (typeof value !== 'number' || (field.min !== undefined && value < field.min))) {
      problems.push(`${at}: invalid number`)
    }
    if (field.type === 'boolean' && typeof value !== 'boolean') problems.push(`${at}: not true or false`)
    if (field.type === 'group') {
      const items = field.repeatable ? value : [value]
      if (!Array.isArray(items) || items.length === 0) problems.push(`${at}: expected at least one entry`)
      else items.forEach((item, i) => problems.push(...valueProblems(field.fields ?? [], item, `${at}[${i}]`)))
    }
  }
  return problems
}

describe('seed data', () => {
  test('every ID is a unique UUID', () => {
    const ids = [
      ...SEED_SITES.map((s) => s.id),
      ...SEED_SPECIES.map((s) => s.id),
      ...SEED_CATEGORIES.flatMap((c) => [c.id, c.version.id]),
      ...SEED_OBSERVATIONS.map((o) => o.id),
    ]
    expect(ids.filter((id) => !UUID.test(id))).toEqual([])
    expect(duplicates(ids)).toEqual([])
  })

  test('names are unique where the database requires it', () => {
    expect(duplicates(SEED_SITES.map((s) => s.name.toLowerCase()))).toEqual([])
    expect(duplicates(SEED_SPECIES.map((s) => `${s.group}:${s.commonName.toLowerCase()}`))).toEqual([])
    expect(duplicates(SEED_CATEGORIES.map((c) => c.name.toLowerCase()))).toEqual([])
  })

  test('site coordinates are valid', () => {
    for (const site of SEED_SITES) {
      expect(Math.abs(site.latitude)).toBeLessThanOrEqual(90)
      expect(Math.abs(site.longitude)).toBeLessThanOrEqual(180)
    }
  })

  test('category forms are well formed', () => {
    const problems = SEED_CATEGORIES.flatMap((c) => fieldProblems(c.version.fields, c.name))
    expect(problems).toEqual([])
  })

  test('sample observations match their forms and would pass the database checks', () => {
    for (const observation of SEED_OBSERVATIONS) {
      expect(observation.siteId ?? observation.locationName).toBeTruthy()
      expect(new Date(observation.observedAt).getTime()).toBeLessThan(Date.now())
    }
    const siteIds = SEED_SITES.map((s) => s.id)
    expect(SEED_OBSERVATIONS.filter((o) => o.siteId && !siteIds.includes(o.siteId))).toEqual([])

    const problems = SEED_OBSERVATIONS.flatMap((o) =>
      valueProblems(o.category.version.fields, o.data, `${o.category.name} sample`),
    )
    expect(problems).toEqual([])
  })
})
