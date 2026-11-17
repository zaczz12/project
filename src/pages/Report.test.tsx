// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import App from '../App'

const supervisor = { id: 's-1', username: 'sam', displayName: 'Sam', role: 'supervisor', mustChangePassword: false }
const record = { id: 'r-1', status: 'complete', observedAt: '2026-11-01T09:00:00+11:00', categoryName: 'Bird Survey', place: 'Site 1', recordedBy: 'Kevin B' }

function summary(days: number, overTime: { start: string; count: number }[]) {
  return {
    days, scope: 'all', totals: { total: 5, complete: 3, draft: 2 }, overTime,
    byLocation: [{ name: 'Site 1', count: 3 }],
    species: [{ name: 'Galah', observations: 2, individuals: 5 }],
    recent: [record],
    attention: {
      drafts: 1, flagged: 1,
      items: [{ ...record, id: 'r-2', status: 'draft', categoryName: null, observedAt: null, place: null, reason: 'sync_conflict' }],
    },
  }
}

function openReport(dashboard: (url: string) => Response | Promise<Response>) {
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === '/api/auth/me') return Response.json({ user: supervisor, expiresAt: '2026-12-01T00:00:00.000Z' })
    if (url.startsWith('/api/dashboard')) return dashboard(url)
    if (url.startsWith('/api/map')) return Response.json({ days: 30, scope: 'all', sites: [], observations: [], withoutCoordinates: 0 })
    return Response.json([])
  }))
  window.history.pushState({}, '', '/report')
  render(<App />)
}

beforeEach(() => {
  // The map panel on this page sizes itself with ResizeObserver, which jsdom does not have
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} unobserve() {} })
})

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('shows the team totals, locations, species and records needing attention, and reloads for a new period', async () => {
  openReport((url) =>
    Response.json(url.endsWith('365')
      ? summary(365, [{ start: '2026-10', count: 1 }, { start: '2026-11', count: 4 }])
      : summary(30, [{ start: '2026-11-01', count: 2 }, { start: '2026-11-02', count: 0 }])))

  expect(await screen.findByText('Observations recorded by the whole team')).toBeDefined()
  expect(await screen.findByText('Galah')).toBeDefined()
  expect(screen.getByText('· 5 seen')).toBeDefined()
  expect(screen.getByText('1 draft to finish · 1 flagged for review')).toBeDefined()
  expect(screen.getByText('Sync conflict')).toBeDefined()
  expect(screen.getAllByText(/No date · No location · Kevin B/)).toHaveLength(1)

  fireEvent.click(screen.getByRole('button', { name: '12 months' }))
  expect(await screen.findByTitle('Nov: 4')).toBeDefined()
})

test('says when there is nothing in the period, and when reports cannot load', async () => {
  openReport(() => Response.json({ ...summary(30, []), totals: { total: 0, complete: 0, draft: 0 } }))
  expect(await screen.findByText('No observations in this period.')).toBeDefined()
  cleanup()

  openReport(() => { throw new TypeError('Failed to fetch') })
  expect(await screen.findByText('Connect to the internet to see reports.')).toBeDefined()
})
