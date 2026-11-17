// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../App'

const supervisor = { id: 'sup-1', username: 'sam', displayName: 'Sam S', role: 'supervisor', mustChangePassword: false }
const ranger = { id: 'ranger-1', username: 'kevin', displayName: 'Kevin B', role: 'ranger', mustChangePassword: false }

const category = {
  id: 'cat-1', name: 'Bird Survey', description: null, isBuiltIn: true, categoryVersionId: 'ver-1', version: 1,
  fields: [{ key: 'birdCount', label: 'Bird count', type: 'number' }],
}
const site = { id: 'site-1', name: 'Bird Survey Site 1', description: null, latitude: -30, longitude: 148 }

function observation(id: string, fields: Record<string, unknown> = {}) {
  return {
    id, status: 'complete', categoryId: 'cat-1', categoryVersionId: 'ver-1', observedAt: '2026-10-09T09:00:00+11:00',
    siteId: 'site-1', locationName: null, notes: 'Kept notes', staffIds: ['ranger-1'], data: { birdCount: 4 },
    createdBy: 'ranger-1', updatedBy: 'ranger-1', createdAt: '2026-10-09T09:00:00+11:00',
    updatedAt: '2026-10-09T18:00:00+11:00', version: 2, deletedAt: null, ...fields,
  }
}

const conflictFlag = {
  id: 'flag-1', observationId: 'obs-1', reason: 'sync_conflict', historyId: 'hist-1', duplicateOfId: null,
  createdAt: '2026-10-09T19:00:00+11:00', resolvedAt: null, resolvedBy: null,
}
const conflictDetail = {
  ...conflictFlag,
  observation: observation('obs-1'),
  otherVersion: {
    id: 'hist-1', observationId: 'obs-1', version: 1, action: 'conflict_copy',
    snapshot: observation('obs-1', { notes: 'Offline notes', data: { birdCount: 7 } }),
    changedBy: 'ranger-1', changedByName: 'Kevin B', changedAt: '2026-10-09T12:00:00+11:00', recordedAt: '2026-10-09T19:00:00+11:00',
  },
  duplicateOf: null,
}
const duplicateDetail = {
  id: 'flag-2', observationId: 'obs-2', reason: 'possible_duplicate', historyId: null, duplicateOfId: 'obs-3',
  createdAt: '2026-10-09T19:00:00+11:00', resolvedAt: null, resolvedBy: null,
  observation: observation('obs-2'),
  duplicateOf: observation('obs-3', { notes: 'First visit' }),
  otherVersion: null,
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

// The table row whose heading cell has this text
function row(table: HTMLElement, heading: RegExp) {
  return within(table).getByRole('rowheader', { name: heading }).closest('tr')!
}

function openPage(me: typeof supervisor, path: string) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const route = `${init.method ?? 'GET'} ${url}`
    if (route === 'GET /api/auth/me') return Response.json({ user: me, expiresAt: '2026-12-01T00:00:00.000Z' })
    if (route === 'GET /api/reviews') return Response.json([{ ...conflictFlag, observation: conflictDetail.observation }])
    if (route === 'GET /api/reviews/flag-1') return Response.json(conflictDetail)
    if (route === 'GET /api/reviews/flag-2') return Response.json(duplicateDetail)
    if (route === 'POST /api/reviews/flag-1/resolve') {
      return Response.json({ ...conflictFlag, resolvedAt: '2026-10-10T08:00:00+11:00', resolvedBy: me.id })
    }
    if (route === 'GET /api/categories') return Response.json([category])
    if (route === 'GET /api/category-definitions/ver-1') return Response.json(category)
    if (route === 'GET /api/sites') return Response.json([site])
    if (route === 'GET /api/staff') return Response.json([{ id: 'ranger-1', displayName: 'Kevin B', role: 'ranger' }])
    return Response.json([], { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  window.history.pushState({}, '', path)
  render(<App />)
  return fetchMock
}

test('rangers cannot open the review screen', async () => {
  const fetchMock = openPage(ranger, '/reviews')

  expect(await screen.findByRole('heading', { name: 'Not permitted' })).toBeDefined()
  expect(fetchMock.mock.calls.some(([url]) => url === '/api/reviews')).toBe(false)
})

test('a supervisor sees the open flags', async () => {
  openPage(supervisor, '/reviews')

  expect(await screen.findByRole('heading', { name: 'Review flagged observations' })).toBeDefined()
  expect(await screen.findByText('Sync conflict')).toBeDefined()
  expect(await screen.findByText('Bird Survey Site 1')).toBeDefined()
  expect(screen.getByRole('link', { name: /^Review sync conflict/ }).getAttribute('href')).toBe('/reviews/flag-1')
})

test('a sync conflict shows the kept and other version side by side', async () => {
  openPage(supervisor, '/reviews/flag-1')

  const table = await screen.findByRole('table')
  expect(within(table).getByText('Kept version')).toBeDefined()
  expect(within(table).getByText('Other version (not kept)')).toBeDefined()
  const notes = row(table, /^Notes.*different/)
  expect(within(notes).getByText('Kept notes')).toBeDefined()
  expect(within(notes).getByText('Offline notes')).toBeDefined()
  // Activity fields use the labels from the category's form
  const count = await waitFor(() => row(table, /^Bird count.*different/))
  expect(within(count).getByText('4')).toBeDefined()
  expect(within(count).getByText('7')).toBeDefined()
})

test('a possible duplicate shows both observations with links to open them', async () => {
  openPage(supervisor, '/reviews/flag-2')

  const table = await screen.findByRole('table')
  expect(within(table).getByText('Flagged observation')).toBeDefined()
  expect(within(table).getByText('Looks like')).toBeDefined()
  expect(within(table).getByText('First visit')).toBeDefined()
  const links = within(table).getAllByRole('link', { name: 'Open observation' }).map((link) => link.getAttribute('href'))
  expect(links).toEqual(['/observations/obs-2/edit', '/observations/obs-3/edit'])
})

test('a supervisor can mark a flag as resolved', async () => {
  const fetchMock = openPage(supervisor, '/reviews/flag-1')

  fireEvent.click(await screen.findByRole('button', { name: 'Mark as resolved' }))

  expect(await screen.findByText(/Resolved by you on/)).toBeDefined()
  await waitFor(() =>
    expect(fetchMock.mock.calls.some(([url, init]) => url === '/api/reviews/flag-1/resolve' && init?.method === 'POST')).toBe(true),
  )
})
