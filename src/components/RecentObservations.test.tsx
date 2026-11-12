// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { getCategories, getObservations, getSites } from '../helper/observationsApi'
import { offlineDb, type offlineObservation } from '../helper/offlineDb'
import type { ActivityCategory, MonitoringSite, Observation } from '../types/observation'
import RecentObservations from './RecentObservations'

vi.mock('../helper/observationsApi', () => ({
  getCategories: vi.fn(),
  getObservations: vi.fn(),
  getSites: vi.fn(),
}))

vi.mock('../helper/offlineDb', () => ({
  deviceStorageAvailable: true,
  offlineDb: { observations: { toArray: vi.fn() } },
}))

function observation(id: string, updatedAt: string, extra: Partial<Observation> = {}): Observation {
  return {
    id,
    status: 'complete',
    categoryId: 'cat-bird',
    categoryVersionId: 'cat-bird-v1',
    observedAt: '2026-10-14T09:30:00.000Z',
    siteId: 'site-1',
    locationName: null,
    locationSource: null,
    notes: null,
    staffIds: [],
    data: {},
    createdBy: 'user-1',
    updatedBy: 'user-1',
    createdAt: updatedAt,
    updatedAt,
    version: 1,
    ...extra,
  }
}

function renderRecent() {
  render(
    <MemoryRouter>
      <RecentObservations />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  vi.mocked(getCategories).mockResolvedValue([{ id: 'cat-bird', name: 'Bird Survey' } as ActivityCategory])
  vi.mocked(getSites).mockResolvedValue([{ id: 'site-1', name: 'Bird Survey Site 1' } as MonitoringSite])
  vi.mocked(offlineDb.observations.toArray).mockResolvedValue([])
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

test('shows the three most recently edited observations, newest first, linking to each', async () => {
  vi.mocked(getObservations).mockResolvedValue([
    observation('oldest', '2026-10-10T00:00:00.000Z', { locationName: 'Oldest place', siteId: null }),
    observation('newest', '2026-10-14T00:00:00.000Z'),
    observation('middle', '2026-10-12T00:00:00.000Z'),
    observation('second', '2026-10-13T00:00:00.000Z'),
  ])
  renderRecent()

  const links = await screen.findAllByRole('link')
  expect(links.map((link) => link.getAttribute('href'))).toEqual([
    '/observations/newest/edit',
    '/observations/second/edit',
    '/observations/middle/edit',
  ])
  expect(screen.getAllByText('Bird Survey')).toHaveLength(3)
  expect(screen.queryByText(/Oldest place/)).toBeNull()
})

test('includes observations saved on this device and marks them as not uploaded', async () => {
  vi.mocked(getObservations).mockRejectedValue(new TypeError('Failed to fetch'))
  vi.mocked(offlineDb.observations.toArray).mockResolvedValue([
    {
      ...observation('local-1', '2026-10-14T00:00:00.000Z', { status: 'draft', siteId: null, locationName: 'River bend' }),
      syncStatus: 'pending',
    } as offlineObservation,
  ])
  renderRecent()

  expect(await screen.findByText(/River bend/)).toBeTruthy()
  expect(screen.getByText('Not uploaded')).toBeTruthy()
  expect(screen.getByText('Draft')).toBeTruthy()
})

test('shows a message when there are no observations', async () => {
  vi.mocked(getObservations).mockResolvedValue([])
  renderRecent()

  expect(await screen.findByText(/No observations yet/)).toBeTruthy()
})
