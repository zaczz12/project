// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import RecordList from './Records'
import { offlineDb } from '../helper/offlineDb'
import { getCategories, getObservations, getSites, getSpecies, getStaff } from '../helper/observationsApi'
import { useAuth, type AuthContextValue } from '../auth/AuthContext'
import { downloadCsv } from '../helper/exportCsv'
import type { ActivityCategory, Observation } from '../types/observation'

vi.mock('../helper/offlineDb', () => ({ offlineDb: { observations: { toArray: vi.fn() } }, deviceStorageAvailable: false }))
vi.mock('../helper/observationsApi', () => ({
  getObservations: vi.fn(),
  getCategories: vi.fn(),
  getSites: vi.fn(),
  getStaff: vi.fn(),
  getSpecies: vi.fn(),
  deleteObservation: vi.fn(),
}))
vi.mock('../helper/categories', () => ({ categoryVersion: vi.fn().mockRejectedValue(new Error('offline')) }))
vi.mock('../auth/AuthContext', () => ({ useAuth: vi.fn() }))
vi.mock('../helper/exportCsv', async (original) => ({ ...(await original()), downloadCsv: vi.fn() }))

const records = [
  { id: 'obs-a', status: 'complete', locationName: 'Namoi bridge', notes: 'First', createdBy: 'u1', staffIds: [], data: {} },
  { id: 'obs-b', status: 'complete', locationName: 'Old weir', notes: 'Second', createdBy: 'u2', staffIds: [], data: {} },
  { id: 'obs-c', status: 'complete', categoryId: 'bird-cat', categoryVersionId: 'bird-v1', locationName: 'Lagoon', notes: 'Third', createdBy: 'u2', staffIds: [], data: {} },
] as unknown as Observation[]

function openRecords(role: string) {
  vi.mocked(useAuth).mockReturnValue({ user: { id: 'u1', role }, loading: false } as unknown as AuthContextValue)
  render(<MemoryRouter><RecordList /></MemoryRouter>)
}

beforeEach(() => {
  vi.mocked(offlineDb.observations.toArray).mockResolvedValue([])
  vi.mocked(getObservations).mockResolvedValue(records)
  vi.mocked(getCategories).mockResolvedValue([{ id: 'bird-cat', name: 'Bird Survey' } as ActivityCategory])
  vi.mocked(getSites).mockResolvedValue([])
  vi.mocked(getStaff).mockResolvedValue([])
  vi.mocked(getSpecies).mockResolvedValue([])
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
})

test('rangers do not see the export button', async () => {
  openRecords('ranger')

  await screen.findByText('First')
  expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull()
})

test('supervisors export only the records that match the filters', async () => {
  openRecords('supervisor')
  await screen.findByText('First')

  fireEvent.change(screen.getByPlaceholderText('Search for keywords'), { target: { value: 'weir' } })
  fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }))

  await waitFor(() => expect(downloadCsv).toHaveBeenCalled())
  const [filename, csv] = vi.mocked(downloadCsv).mock.calls[0]
  expect(filename).toMatch(/^observations-\d{4}-\d{2}-\d{2}\.csv$/)
  expect(csv).toContain('obs-b')
  expect(csv).not.toContain('obs-a')
})

test('warns when an activity\'s fields cannot be loaded', async () => {
  openRecords('supervisor')
  await screen.findByText('Third')

  fireEvent.change(screen.getByPlaceholderText('Search for keywords'), { target: { value: 'lagoon' } })
  fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }))

  expect(await screen.findByText(/the fields for Bird Survey could not be loaded/)).toBeDefined()
  expect(downloadCsv).toHaveBeenCalled()
})

test('there is nothing to export when no records match the filters', async () => {
  openRecords('supervisor')
  await screen.findByText('First')

  fireEvent.change(screen.getByPlaceholderText('Search for keywords'), { target: { value: 'no such place' } })

  expect(await screen.findByText('No observations match with your filters')).toBeDefined()
  expect(screen.queryByRole('button', { name: 'Export CSV' })).toBeNull()
})

test('filters records by activity and date, and Clear Filters brings them all back', async () => {
  const observation = (id: string, notes: string, observedAt: string, categoryId?: string) =>
    ({ id, status: 'complete', notes, observedAt, categoryId, categoryVersionId: categoryId && 'bird-v1', createdBy: 'u1', staffIds: [], data: {} }) as unknown as Observation
  vi.mocked(getObservations).mockResolvedValue([
    observation('a', 'Alpha', '2026-11-01T12:00:00Z', 'bird-cat'),
    observation('b', 'Beta', '2026-11-20T12:00:00Z', 'bird-cat'),
    observation('c', 'Gamma', '2026-11-10T12:00:00Z'),
  ])
  openRecords('ranger')
  await screen.findByText('Alpha')

  fireEvent.change(screen.getByDisplayValue('All categories'), { target: { value: 'bird-cat' } })
  expect(screen.queryByText('Gamma')).toBeNull()

  const [from, to] = Array.from(document.querySelectorAll('input[type=date]'))
  fireEvent.change(from, { target: { value: '2026-11-05' } })
  expect(screen.queryByText('Alpha')).toBeNull()
  fireEvent.change(to, { target: { value: '2026-11-15' } })
  expect(await screen.findByText('No observations match with your filters')).toBeDefined()

  fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }))
  for (const notes of ['Alpha', 'Beta', 'Gamma']) expect(await screen.findByText(notes)).toBeDefined()
})

test('filters records by site, staff member and sync status, and sorts by activity', async () => {
  const observation = (id: string, notes: string, extra: object) =>
    ({ id, status: 'complete', notes, observedAt: '2026-11-01T12:00:00Z', createdBy: 'u1', staffIds: [], data: {}, ...extra }) as unknown as Observation
  vi.mocked(getObservations).mockResolvedValue([
    observation('a', 'Alpha', { siteId: 'site-1', categoryId: 'bird-cat', categoryVersionId: 'bird-v1' }),
    observation('b', 'Beta', { locationName: 'Old weir', staffIds: ['u2'], categoryId: 'bird-cat', categoryVersionId: 'bird-v1' }),
    observation('c', 'Gamma', { locationName: 'Lagoon' }),
  ])
  vi.mocked(getSites).mockResolvedValue([{ id: 'site-1', name: 'Namoi bridge' }] as never)
  vi.mocked(getStaff).mockResolvedValue([{ id: 'u2', displayName: 'Kevin B' }] as never)
  openRecords('ranger')
  await screen.findByText('Alpha')
  const order = () => ['Alpha', 'Beta', 'Gamma'].map((n) => screen.queryByText(n)).filter((el): el is HTMLElement => !!el)
    .sort((x, y) => (x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1)).map((el) => el.textContent)

  fireEvent.change(screen.getByDisplayValue('All sites'), { target: { value: 'site:site-1' } })
  expect(order()).toEqual(['Alpha'])
  fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }))

  fireEvent.change(screen.getByDisplayValue('All staff'), { target: { value: 'u2' } })
  expect(order()).toEqual(['Beta'])
  fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }))

  // Records from the server count as synced
  fireEvent.change(screen.getByDisplayValue('All statuses'), { target: { value: 'failed' } })
  expect(await screen.findByText('No observations match with your filters')).toBeDefined()
  fireEvent.click(screen.getByRole('button', { name: 'Clear Filters' }))

  fireEvent.change(screen.getByDisplayValue('Observation Date: newest to oldest'), { target: { value: 'category-desc' } })
  expect(order()[0]).toBe('Gamma')
  fireEvent.change(screen.getByDisplayValue('Activity Category: descending'), { target: { value: 'category-asc' } })
  expect(order()[2]).toBe('Gamma')
})
