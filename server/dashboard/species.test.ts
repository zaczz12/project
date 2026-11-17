import { describe, expect, it } from 'vitest'
import { tallySpecies, type Field } from './species.js'

const birds: Field[] = [
  {
    key: 'birds',
    label: 'Birds',
    type: 'group',
    fields: [
      { key: 'species', label: 'Species', type: 'species' },
      { key: 'count', label: 'Number observed', type: 'number' },
    ],
  },
]
const turtle: Field[] = [{ key: 'species', label: 'Species', type: 'species' }]

describe('tallySpecies', () => {
  it('counts species inside groups, using the count field and merging names that differ only by case', () => {
    const names = new Map([['id-galah', 'Galah']])
    const result = tallySpecies(
      [
        { fields: birds, data: { birds: [{ species: 'id-galah', count: 3 }, { species: 'Emu', count: 1 }] } },
        // A name typed in before the species existed, and a single group item that is not an array
        { fields: birds, data: { birds: { species: 'galah', count: 2 } } },
        { fields: birds, data: { birds: [{ species: 'emu', count: 4 }] } },
      ],
      names,
    )

    expect(result).toEqual([
      { name: 'Galah', observations: 2, individuals: 5 },
      { name: 'Emu', observations: 2, individuals: 5 },
    ])
  })

  it('counts one animal when there is no valid count, skips observations without fields, and keeps the top 8', () => {
    const many = Array.from({ length: 10 }, (_, i) => ({ fields: turtle, data: { species: `species-${i}` } }))
    const result = tallySpecies(
      [
        { fields: undefined, data: { species: 'ignored' } },
        { fields: birds, data: { birds: [{ species: 'Bad count', count: 'many' }] } },
        ...many,
      ],
      new Map(),
    )

    expect(result).toHaveLength(8)
    expect(result.find((item) => item.name === 'Bad count')).toMatchObject({ observations: 1, individuals: 1 })
    expect(result.some((item) => item.name === 'ignored')).toBe(false)
  })
})
