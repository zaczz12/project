export type Field = { key: string; label: string; type: string; fields?: Field[] }

export type SpeciesTally = { name: string; observations: number; individuals: number }

// A number field next to the species that holds how many were seen, e.g. "Number observed"
const isCountField = (field: Field) =>
  field.type === 'number' && (field.key === 'count' || /^(count|number (observed|seen)|how many)/i.test(field.label))

// Every species recorded in one observation's data, with how many were seen.
// Forms without a count field (e.g. one turtle per record) count each entry as one.
function speciesIn(fields: Field[], data: Record<string, unknown>, found: Map<string, number>) {
  const countField = fields.find(isCountField)
  for (const field of fields) {
    const value = data[field.key]
    if (field.type === 'species' && typeof value === 'string' && value.trim()) {
      const count = countField ? Number(data[countField.key]) : 1
      found.set(value, (found.get(value) ?? 0) + (Number.isFinite(count) && count > 0 ? count : 1))
    } else if (field.type === 'group' && field.fields && value && typeof value === 'object') {
      for (const item of Array.isArray(value) ? value : [value]) {
        if (item && typeof item === 'object') speciesIn(field.fields, item as Record<string, unknown>, found)
      }
    }
  }
}

// The species recorded in one observation, as saved in the form: an ID, or a name typed in
// before the species was added
export function speciesRecorded(fields: Field[], data: Record<string, unknown>) {
  const found = new Map<string, number>()
  speciesIn(fields, data, found)
  return [...found.keys()]
}

// names maps species IDs to names. Names typed in before a species was added are kept as typed.
export function tallySpecies(
  observations: { fields: Field[] | undefined; data: Record<string, unknown> }[],
  names: Map<string, string>,
): SpeciesTally[] {
  const tallies = new Map<string, SpeciesTally>()
  for (const { fields, data } of observations) {
    if (!fields) continue
    const found = new Map<string, number>()
    speciesIn(fields, data, found)
    for (const [value, count] of found) {
      const name = names.get(value) ?? value.trim()
      const tally = tallies.get(name.toLowerCase()) ?? { name, observations: 0, individuals: 0 }
      tally.observations += 1
      tally.individuals += count
      tallies.set(name.toLowerCase(), tally)
    }
  }
  return [...tallies.values()].sort((a, b) => b.observations - a.observations || b.individuals - a.individuals).slice(0, 8)
}
