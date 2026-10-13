// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, expect, test, vi } from 'vitest'
import Signup from './Signup'

afterEach(() => { cleanup(); vi.unstubAllGlobals() })
function setup() {
  render(<MemoryRouter><Signup /></MemoryRouter>)
  fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'River Ranger' } })
  fireEvent.change(screen.getByLabelText('Username'), { target: { value: 'river_ranger' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'a long river password' } })
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'a long river password' } })
}
test('submits to the API and confirms account creation', async () => {
  const fetchMock = vi.fn().mockResolvedValue(new Response(JSON.stringify({ user: { displayName: 'River Ranger' } }), { status: 201 }))
  vi.stubGlobal('fetch', fetchMock)
  setup()
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect((screen.getByRole('button', { name: 'Creating your account…' }) as HTMLButtonElement).disabled).toBe(true)
  await screen.findByRole('heading', { name: 'Welcome, River Ranger.' })
  expect(fetchMock).toHaveBeenCalledWith('/api/auth/signup', expect.objectContaining({ method: 'POST', body: JSON.stringify({ displayName: 'River Ranger', username: 'river_ranger', email: '', password: 'a long river password' }) }))
})
test('rejects mismatched passwords without sending a request', () => {
  const fetchMock = vi.fn()
  vi.stubGlobal('fetch', fetchMock)
  setup()
  fireEvent.change(screen.getByLabelText('Confirm password'), { target: { value: 'different long password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect(screen.getByText('Your passwords do not match.')).toBeDefined()
  expect(fetchMock).not.toHaveBeenCalled()
})
test('shows duplicate-account errors and permits retry', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(JSON.stringify({ message: 'Already registered.' }), { status: 409 })))
  setup()
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect((await screen.findByRole('alert')).textContent).toBe('Already registered.')
  expect((screen.getByRole('button', { name: 'Create account' }) as HTMLButtonElement).disabled).toBe(false)
})
test('shows connection failures', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
  setup()
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect((await screen.findByRole('alert')).textContent).toContain('Unable to connect')
})
