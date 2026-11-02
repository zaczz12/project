// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from '../App'

const admin = { id: 'admin-1', username: 'zoe', displayName: 'Zoe', role: 'administrator', mustChangePassword: false }
const kevin = {
  id: 'user-2', username: 'kevin', displayName: 'Kevin B', email: null, role: 'ranger',
  isActive: true, mustChangePassword: false, createdAt: '2026-11-01T00:00:00.000Z',
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

// Fakes the API: the logged in user is `me`, and /api/users holds Kevin
function openUsersPage(me: typeof admin) {
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const route = `${init.method ?? 'GET'} ${url}`
    if (route === 'GET /api/auth/me') return Response.json({ user: me, expiresAt: '2026-12-01T00:00:00.000Z' })
    if (route === 'GET /api/users') return Response.json([kevin])
    if (route === 'POST /api/users') {
      const body = JSON.parse(String(init.body))
      return Response.json({ ...kevin, id: 'user-3', ...body, email: null, mustChangePassword: body.temporary }, { status: 201 })
    }
    if (route === `PUT /api/users/${kevin.id}/password`) return Response.json({ ...kevin, mustChangePassword: true })
    return Response.json([], { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  window.history.pushState({}, '', '/users')
  render(<App />)
  return fetchMock
}

test('only administrators can open the page', async () => {
  openUsersPage({ ...admin, role: 'ranger' })

  expect(await screen.findByRole('heading', { name: 'Not permitted' })).toBeDefined()
  expect(screen.queryByRole('heading', { name: 'Manage users' })).toBeNull()
})

test('an administrator can add a staff member with a temporary password', async () => {
  const fetchMock = openUsersPage(admin)
  await screen.findByText('Kevin B')

  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Mia R' } })
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'mia' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'emu creek camp' } })
  fireEvent.click(screen.getByRole('button', { name: 'Add staff member' }))

  expect(await screen.findByText('Mia R')).toBeDefined()
  const post = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')!
  expect(JSON.parse(String(post[1]!.body))).toMatchObject({
    username: 'mia', displayName: 'Mia R', role: 'ranger', password: 'emu creek camp', temporary: true,
  })
})

test("an administrator can reset someone's password", async () => {
  const fetchMock = openUsersPage(admin)

  fireEvent.click(await screen.findByRole('button', { name: 'Reset password' }))
  fireEvent.change(screen.getByLabelText('New password for Kevin B'), { target: { value: 'turtle nest site' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))

  await waitFor(() => expect(screen.getByText('Must choose a new password')).toBeDefined())
  const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')!
  expect(JSON.parse(String(put[1]!.body))).toEqual({ password: 'turtle nest site', temporary: true })
})
