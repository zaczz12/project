// @vitest-environment jsdom
import { render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.clear()
})

test('renders the app heading', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () =>
      Response.json({
        user: { id: 'u1', username: 'ranger', displayName: 'Test Ranger', role: 'ranger', mustChangePassword: false },
        expiresAt: '2026-11-09T00:00:00.000Z',
      }),
    ),
  )
  window.history.pushState({}, '', '/')

  render(<App />)

  expect(await screen.findByRole('heading', { name: /^Good (morning|afternoon|evening), Test Ranger$/ })).toBeDefined()
})


