// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'

const ranger = { id: 'ranger-1', username: 'kevin', displayName: 'Kevin B', role: 'ranger', mustChangePassword: false }

const mapData = {
  days: 30,
  scope: 'own',
  sites: [{ id: 'site-1', name: 'Bird Survey Site 1', description: null, latitude: -30.01, longitude: 148.1 }],
  observations: [
    {
      id: 'obs-1', status: 'complete', observedAt: '2026-10-09T09:00:00+11:00', categoryId: 'cat-1', categoryName: 'Bird Survey',
      place: 'Bird Survey Site 1', recordedBy: 'Kevin B', latitude: -30.02, longitude: 148.11,
    },
  ],
  withoutCoordinates: 2,
}

const category = { id: 'cat-1', name: 'Bird Survey', description: null, isBuiltIn: true, categoryVersionId: 'ver-1', version: 1, fields: [] }

beforeEach(() => {
  // Leaflet sizes the map with ResizeObserver, which jsdom does not have
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

function openPage(path: string, { offline = false } = {}) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const route = `${init.method ?? 'GET'} ${url}`
    if (route === 'GET /api/auth/me') return Response.json({ user: ranger, expiresAt: '2026-12-01T00:00:00.000Z' })
    if (url.startsWith('/api/map')) {
      if (offline) throw new TypeError('Failed to fetch')
      return Response.json(mapData)
    }
    if (url.startsWith('/api/dashboard')) {
      return Response.json({
        days: 30, scope: 'own', totals: { total: 3, complete: 3, draft: 0 }, overTime: [], byLocation: [], species: [],
        recent: [], attention: { drafts: 0, flagged: 0, items: [] },
      })
    }
    if (route === 'GET /api/categories') return Response.json([category])
    if (route === 'GET /api/sites') return Response.json(mapData.sites)
    return Response.json([])
  })
  vi.stubGlobal('fetch', fetchMock)
  window.history.pushState({}, '', path)
  render(<App />)
  return fetchMock
}

const mapRequests = (fetchMock: ReturnType<typeof openPage>) =>
  fetchMock.mock.calls.map(([url]) => String(url)).filter((url) => url.startsWith('/api/map'))

test('shows sites and observations as markers and in the list', async () => {
  openPage('/maps')

  expect(await screen.findByRole('heading', { name: 'Maps & Locations' })).toBeDefined()
  expect(await screen.findByTitle('Bird Survey')).toBeDefined()
  expect(screen.getByTitle('Bird Survey Site 1')).toBeDefined()
  expect(screen.getByRole('link', { name: /Bird Survey.*Bird Survey Site 1/ }).getAttribute('href')).toBe('/observations/obs-1/edit')
  expect(screen.getByText(/2 without coordinates not shown/)).toBeDefined()
})

test('filters by period and activity', async () => {
  const fetchMock = openPage('/maps')
  await screen.findByTitle('Bird Survey')

  fireEvent.change(screen.getByLabelText('Period'), { target: { value: '7' } })
  await waitFor(() => expect(mapRequests(fetchMock).at(-1)).toBe('/api/map?days=7'))

  fireEvent.change(await screen.findByLabelText('Activity'), { target: { value: 'cat-1' } })
  await waitFor(() => expect(mapRequests(fetchMock).at(-1)).toBe('/api/map?days=7&categoryId=cat-1'))
})

test('says the map cannot load offline and still shows the rest of the page', async () => {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false)
  openPage('/maps', { offline: true })

  expect(await screen.findByText(/can’t load without an internet connection/)).toBeDefined()
  expect(await screen.findByText(/only observations saved on this device are shown/)).toBeDefined()
  vi.restoreAllMocks()
})

test('the Reports dashboard shows a map panel for the selected period', async () => {
  openPage('/report')

  expect(await screen.findByRole('heading', { name: 'Map' })).toBeDefined()
  expect(screen.getByRole('link', { name: 'Open full map' }).getAttribute('href')).toBe('/maps?days=30')
  expect(await screen.findByText(/2 without coordinates are counted above but not shown/)).toBeDefined()
})
