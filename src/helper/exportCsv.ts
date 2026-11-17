import type { ActivityCategory, FieldDefinition, Observation, SpeciesOption } from '../types/observation'

export type ExportObservation = Observation & { syncStatus?: string }

// Everything needed to turn IDs into the names people see in the app
export type ExportLookups = {
  categoryNames: Map<string, string>
  // Field definitions for each category version, so old records use the labels they were saved with
  versions: Map<string, ActivityCategory>
  sites: Map<string, string>
  staff: Map<string, string>
  species: SpeciesOption[]
}

type Cell = string | number | null | undefined

const BASE_COLUMNS = [
  'Observation ID',
  'Activity',
  'Record status',
  'Date',
  'Time',
  'Site',
  'Latitude',
  'Longitude',
  'GPS accuracy (m)',
  'Location entered by',
  'Staff present',
  'Notes',
  'Recorded by',
  'Last updated',
  'Sync status',
]

const pad = (n: number) => String(n).padStart(2, '0')

function localDate(value: string | null | undefined) {
  const date = new Date(value ?? '')
  return Number.isNaN(date.getTime()) ? null : date
}

const dayOf = (date: Date | null) => date && `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
const timeOf = (date: Date | null) => date && `${pad(date.getHours())}:${pad(date.getMinutes())}`

// A field named like one of the standard columns, e.g. "Notes", gets its own column
function columnLabel(field: FieldDefinition) {
  const label = field.unit ? `${field.label} (${field.unit})` : field.label
  return BASE_COLUMNS.includes(label) ? `${label} (activity)` : label
}

function speciesName(id: unknown, species: SpeciesOption[]) {
  const found = species.find((s) => s.id === id)
  if (!found) return typeof id === 'string' ? id : ''
  return found.scientificName ? `${found.commonName} (${found.scientificName})` : found.commonName
}

// Turns a stored value into what a person would read, e.g. true becomes Yes
function readable(field: FieldDefinition, value: unknown, species: SpeciesOption[]): Cell {
  if (value === undefined || value === null || value === '') return ''
  switch (field.type) {
    case 'boolean':
      return value === true ? 'Yes' : value === false ? 'No' : String(value)
    case 'select':
      return field.options?.find((o) => o.value === value)?.label ?? String(value)
    case 'species':
      return speciesName(value, species)
    case 'photo':
      return 'Photo attached'
    case 'number':
      return typeof value === 'number' ? value : String(value)
    default:
      return typeof value === 'object' ? JSON.stringify(value) : String(value)
  }
}

function fieldsOf(obs: ExportObservation, lookups: ExportLookups) {
  return (obs.categoryVersionId && lookups.versions.get(obs.categoryVersionId)?.fields) || []
}

// Custom fields become columns, in the order they first appear. Fields with the same
// label share a column, e.g. "Turtle species" in every turtle activity.
function customColumns(observations: ExportObservation[], lookups: ExportLookups) {
  const columns: string[] = []
  const add = (field: FieldDefinition) => {
    const label = columnLabel(field)
    if (!columns.includes(label)) columns.push(label)
  }
  for (const obs of observations) {
    for (const field of fieldsOf(obs, lookups)) {
      if (field.type === 'group') (field.fields ?? []).forEach(add)
      else add(field)
    }
  }
  return columns
}

// One row per observation, or one row per item when it has a repeatable group,
// e.g. a Bird Survey with three species gives three rows.
function rowsFor(obs: ExportObservation, lookups: ExportLookups, columns: string[]): Cell[][] {
  const at = localDate(obs.observedAt)
  const site = (obs.siteId && lookups.sites.get(obs.siteId)) || obs.locationName || ''
  const base: Cell[] = [
    obs.id,
    (obs.categoryId && lookups.categoryNames.get(obs.categoryId)) || '',
    obs.status === 'draft' ? 'Draft' : 'Complete',
    dayOf(at),
    timeOf(at),
    site,
    obs.latitude,
    obs.longitude,
    obs.locationAccuracyM == null ? '' : Math.round(obs.locationAccuracyM * 10) / 10,
    obs.locationSource === 'gps' ? 'GPS' : obs.locationSource === 'manual' ? 'Manual' : '',
    (obs.staffIds ?? []).map((id) => lookups.staff.get(id) ?? 'Unknown staff member').join(', '),
    obs.notes,
    lookups.staff.get(obs.createdBy) ?? '',
    dayOf(localDate(obs.updatedAt)) && `${dayOf(localDate(obs.updatedAt))} ${timeOf(localDate(obs.updatedAt))}`,
    obs.syncStatus === 'pending' ? 'Pending' : obs.syncStatus === 'failed' ? 'Failed' : 'Synced',
  ]

  const data = obs.data ?? {}
  const fields = fieldsOf(obs, lookups)
  const single = new Map<string, Cell>()
  const groups: Array<{ field: FieldDefinition; items: Record<string, unknown>[] }> = []

  for (const field of fields) {
    if (field.type === 'group') {
      const value = data[field.key]
      const items = Array.isArray(value) ? value : value && typeof value === 'object' ? [value] : []
      groups.push({ field, items: items as Record<string, unknown>[] })
    } else {
      single.set(columnLabel(field), readable(field, data[field.key], lookups.species))
    }
  }

  const rowCount = Math.max(1, ...groups.map((g) => g.items.length))
  return Array.from({ length: rowCount }, (_, i) => {
    const values = new Map(single)
    for (const { field, items } of groups) {
      for (const sub of field.fields ?? []) {
        values.set(columnLabel(sub), readable(sub, items[i]?.[sub.key], lookups.species))
      }
    }
    return [...base, ...columns.map((label) => values.get(label) ?? '')]
  })
}

function csvCell(value: Cell) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  // Stops Excel treating typed text such as "=SUM(...)" as a formula
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function observationsToCsv(observations: ExportObservation[], lookups: ExportLookups) {
  const columns = customColumns(observations, lookups)
  const rows = [[...BASE_COLUMNS, ...columns], ...observations.flatMap((obs) => rowsFor(obs, lookups, columns))]
  // The byte order mark tells Excel the file is UTF-8, so names with accents show correctly
  return '\uFEFF' + rows.map((row) => row.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

export function downloadCsv(filename: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}

export function exportFilename(now = new Date()) {
  return `observations-${dayOf(now)}.csv`
}
