// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, test, vi } from 'vitest'
import App from './App.tsx'

const ranger = { id: 'u1', username: 'kevin', displayName: 'Kevin B', role: 'ranger', mustChangePassword: false }
const session = (user = ranger) => ({ user, expiresAt: '2026-11-09T00:00:00.000Z' })

type Handler = (body: Record<string, string>) => Response

// Fakes the /api/auth routes. Unlisted routes answer 401, like the real API without a session.
function mockApi(routes: Record<string, Handler>) {
  const fetchMock = vi.fn(async (url: string, init?: RequestInit) => {
    const handler = routes[`${init?.method ?? 'GET'} ${url}`]
    if (!handler) return Response.json({ error: 'not_authenticated', message: 'Please log in.' }, { status: 401 })
    return handler(init?.body ? JSON.parse(String(init.body)) : {})
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function openApp(path: string) {
  window.history.pushState({}, '', path)
  render(<App />)
}

function signIn(username: string, password: string) {
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: username } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: password } })
  fireEvent.click(screen.getByRole('button', { name: /sign in/i }))
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
})

describe('login page', () => {
  test('asks for a username, not an email', async () => {
    mockApi({})
    openApp('/login')

    expect(await screen.findByLabelText('Username')).toBeDefined()
    expect(screen.queryByLabelText('Email')).toBeNull()
  })

  test('signing in goes to the home page and shows the name and role', async () => {
    const fetchMock = mockApi({ 'POST /api/auth/login': () => Response.json(session()) })
    openApp('/login')

    signIn('kevin', 'brolga river')

    expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening), Kevin B$/ })).toBeDefined()
    expect(screen.queryByRole('button', { name: 'Log out' })).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Open profile menu' }))
    expect(screen.getByText('Kevin B (Ranger)')).toBeDefined()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ body: JSON.stringify({ username: 'kevin', password: 'brolga river' }) }),
    )
  })

  test('the password can be shown and hidden', async () => {
    mockApi({})
    openApp('/login')

    const password = (await screen.findByLabelText('Password')) as HTMLInputElement
    expect(password.type).toBe('password')

    fireEvent.click(screen.getByRole('button', { name: 'Show password' }))
    expect(password.type).toBe('text')

    fireEvent.click(screen.getByRole('button', { name: 'Hide password' }))
    expect(password.type).toBe('password')
  })

  test('shows the message from the API when sign in fails', async () => {
    mockApi({
      'POST /api/auth/login': () =>
        Response.json({ error: 'invalid_credentials', message: 'Incorrect username or password' }, { status: 401 }),
    })
    openApp('/login')

    signIn('kevin', 'wrong')

    expect((await screen.findByRole('alert')).textContent).toBe('Incorrect username or password')
  })

  test('shows a connection message when the API cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    openApp('/login')

    signIn('kevin', 'brolga river')

    expect((await screen.findByRole('alert')).textContent).toContain("Can't connect right now")
  })
})

describe('protected pages', () => {
  test('send users who are not logged in to the login page', async () => {
    mockApi({})
    openApp('/records')

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined()
  })

  test('return to the page the user asked for after signing in', async () => {
    mockApi({ 'POST /api/auth/login': () => Response.json(session()) })
    openApp('/new-observation')

    await screen.findByLabelText('Username')
    signIn('kevin', 'brolga river')

    expect(await screen.findByRole('heading', { name: 'New Observation' })).toBeDefined()
  })

  test('users with a temporary password must choose a new one first', async () => {
    mockApi({
      'POST /api/auth/login': () => Response.json(session({ ...ranger, mustChangePassword: true })),
      'POST /api/auth/change-password': () => Response.json({ user: ranger }),
    })
    openApp('/login')

    signIn('kevin', 'temporary pass')
    expect(await screen.findByRole('heading', { name: 'Choose a new password' })).toBeDefined()

    fireEvent.change(screen.getByLabelText('Current password'), { target: { value: 'temporary pass' } })
    fireEvent.change(screen.getByLabelText('New password'), { target: { value: 'emu creek camp' } })
    fireEvent.change(screen.getByLabelText('Type the new password again'), { target: { value: 'emu creek camp' } })
    fireEvent.click(screen.getByRole('button', { name: 'Save new password' }))

    expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening), Kevin B$/ })).toBeDefined()
  })

  test('still open offline using the cached session', async () => {
    localStorage.setItem('ranger-session', JSON.stringify(session()))
    vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('Failed to fetch'))))
    openApp('/')

    expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening), Kevin B$/ })).toBeDefined()
  })

  test('log out returns to the login page', async () => {
    mockApi({
      'GET /api/auth/me': () => Response.json(session()),
      'POST /api/auth/logout': () => Response.json({ ok: true }),
    })
    openApp('/')

    fireEvent.click(await screen.findByRole('button', { name: 'Open profile menu' }))
    fireEvent.click(screen.getByRole('button', { name: 'Log out' }))

    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeDefined()
    expect(localStorage.getItem('ranger-session')).toBeNull()
  })
})


