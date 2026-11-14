import type { Observation } from '../types/observation'

export type ExportObservation = Observation & { syncStatus?: string }

// Everything needed to turn IDs into the names people see in the app
export type ExportLookups = {
  categoryNames: Map<string, string>
  sites: Map<string, string>
  staff: Map<string, string>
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

function rowFor(obs: ExportObservation, lookups: ExportLookups): Cell[] {
  const at = localDate(obs.observedAt)
  const site = (obs.siteId && lookups.sites.get(obs.siteId)) || obs.locationName || ''
  return [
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
}

function csvCell(value: Cell) {
  if (value === null || value === undefined) return ''
  let text = String(value)
  // Stops Excel treating typed text such as "=SUM(...)" as a formula
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(text)) text = `'${text}`
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export function observationsToCsv(observations: ExportObservation[], lookups: ExportLookups) {
  const rows = [BASE_COLUMNS, ...observations.map((obs) => rowFor(obs, lookups))]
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
