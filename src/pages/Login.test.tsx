/// <reference types="node" />
// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import { createAuthController } from '../../server/controllers/auth.controller'
import { FakeAuthRepository } from '../../server/repositories/auth.repository.fake'
import { createAuthService } from '../../server/services/auth.service'
import Login from './Login'
import AuthProvider from '../auth/AuthProvider'
import RequireAuth from '../auth/RequireAuth'
import ChangePassword from './ChangePassword'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

function setup(mustChangePassword = false) {
  const repo = new FakeAuthRepository()
  repo.addUser({ username: 'ranger', password: 'brolga river', mustChangePassword })
  const api = createAuthController(createAuthService(repo))
  let cookie = ''
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const headers = new Headers(init.headers)
    if (cookie) headers.set('Cookie', cookie)
    const response = await api.request(url.replace('/api/auth', ''), { ...init, headers })
    cookie = response.headers.get('Set-Cookie')?.split(';')[0] ?? cookie
    return response
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <AuthProvider>
    <MemoryRouter initialEntries={['/login']}>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAuth />}>
          <Route path="/change-password" element={<ChangePassword />} />
          <Route path="/" element={<h1>Home</h1>} />
        </Route>
      </Routes>
    </MemoryRouter>
    </AuthProvider>,
  )
  return fetchMock
}

function signIn(password = 'brolga river') {
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'ranger' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

test('submits username credentials to the backend and navigates home', async () => {
  const fetchMock = setup()
  signIn()
  expect((screen.getByRole('button', { name: 'Signing in…' }) as HTMLButtonElement).disabled).toBe(true)
  await screen.findByRole('heading', { name: 'Home' })
  expect(fetchMock).toHaveBeenCalledWith('/api/auth/login', expect.objectContaining({
    credentials: 'same-origin',
    body: JSON.stringify({ username: 'ranger', password: 'brolga river' }),
  }))
})

test('shows backend credential errors and allows retrying', async () => {
  setup()
  signIn('incorrect password')
  expect((await screen.findByRole('alert')).textContent).toBe('Incorrect username or password')
  await waitFor(() => expect((screen.getByRole('button', { name: 'Sign in' }) as HTMLButtonElement).disabled).toBe(false))
  signIn()
  await screen.findByRole('heading', { name: 'Home' })
})

test('requires a new password for temporary accounts before navigating home', async () => {
  setup(true)
  signIn()
  await screen.findByLabelText('New password')
  expect(screen.queryByRole('heading', { name: 'Home' })).toBeNull()
  fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'brolga river' } })
  fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'a fresh river password' } })
  fireEvent.change(screen.getByLabelText('Type the new password again'), { target: { value: 'a fresh river password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))
  // Hashing the new password with bcrypt takes longer than the 1s default wait
  await screen.findByRole('heading', { name: 'Home' }, { timeout: 10000 })
})

test('shows a connection error when the backend is unavailable', async () => {
  const fetchMock = setup()
  fetchMock.mockRejectedValueOnce(new TypeError('Failed to fetch'))
  signIn()
  expect((await screen.findByRole('alert')).textContent).toContain("Can't connect right now")
})

