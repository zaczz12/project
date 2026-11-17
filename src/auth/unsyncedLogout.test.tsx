// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import AuthProvider from './AuthProvider'
import { useAuth } from './AuthContext'

const mocks = vi.hoisted(() => ({ count: vi.fn(), sync: vi.fn(), logout: vi.fn(), login: vi.fn() }))
const user = { id: 'u1', username: 'ranger', displayName: 'Ranger', role: 'ranger', mustChangePassword: false }
vi.mock('./api', async (original) => ({
  ...await original<typeof import('./api')>(),
  getSession: async () => ({ user, expiresAt: '' }),
  logout: mocks.logout,
  login: mocks.login,
}))
vi.mock('../helper/offlineDb', () => ({
  deviceStorageAvailable: true,
  offlineDb: { observations: { where: () => ({ anyOf: () => ({ filter: () => ({ count: mocks.count }) }) }) } },
}))
vi.mock('../helper/sync', () => ({ syncNow: mocks.sync }))

function Controls() {
  const { user, loading, logout, login } = useAuth()
  if (loading) return null
  return <><p>{user?.displayName ?? 'Logged out'}</p>
    <button onClick={() => void logout()}>Leave</button>
    <button onClick={() => void login('other', 'password').catch(() => {})}>Switch user</button></>
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.count.mockResolvedValue(2)
  mocks.sync.mockResolvedValue({ needsLogin: false, offline: false })
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', '') }
})
afterEach(() => { cleanup(); localStorage.clear() })

async function open(action = 'Leave') {
  render(<AuthProvider><Controls /></AuthProvider>)
  fireEvent.click(await screen.findByRole('button', { name: action }))
  await screen.findByRole('dialog')
}

test('cancel preserves the session and does not call logout', async () => {
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(screen.getByText('Ranger')).toBeDefined()
  expect(mocks.logout).not.toHaveBeenCalled()
})

test('sync completes before logging out', async () => {
  await open()
  mocks.count.mockResolvedValue(0)
  fireEvent.click(screen.getByRole('button', { name: 'Sync first' }))
  await screen.findByText('Logged out')
  expect(mocks.sync).toHaveBeenCalledWith(user)
  expect(mocks.logout).toHaveBeenCalledOnce()
})

test('remaining failed records prevent logout after sync', async () => {
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Sync first' }))
  await screen.findByRole('alert')
  expect(mocks.logout).not.toHaveBeenCalled()
  expect(screen.getByRole('dialog')).toBeDefined()
})

test('switching users waits for the warning and can be cancelled', async () => {
  await open('Switch user')
  expect(mocks.login).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(mocks.login).not.toHaveBeenCalled()
})

test('records can be kept on the device when continuing without sync', async () => {
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Continue without syncing' }))
  await screen.findByText('Logged out')
  expect(mocks.sync).not.toHaveBeenCalled()
})

test('no warning is shown when all records are synced', async () => {
  mocks.count.mockResolvedValue(0)
  render(<AuthProvider><Controls /></AuthProvider>)
  fireEvent.click(await screen.findByRole('button', { name: 'Leave' }))
  await screen.findByText('Logged out')
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('sync completes before switching to the next user', async () => {
  mocks.login.mockResolvedValue({ user: { ...user, id: 'u2', displayName: 'Other ranger' }, expiresAt: '' })
  await open('Switch user')
  mocks.count.mockResolvedValue(0)
  fireEvent.click(screen.getByRole('button', { name: 'Sync first' }))
  await screen.findByText('Other ranger')
  expect(mocks.sync).toHaveBeenCalledWith(user)
  expect(mocks.login).toHaveBeenCalledWith('other', 'password')
  expect(mocks.sync.mock.invocationCallOrder[0]).toBeLessThan(mocks.login.mock.invocationCallOrder[0])
})

test.each([
  { needsLogin: false, offline: true },
  { needsLogin: true, offline: false },
])('keeps the session when sync cannot finish: %j', async (result) => {
  mocks.sync.mockResolvedValue(result)
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Sync first' }))
  await screen.findByRole('alert')
  expect(mocks.logout).not.toHaveBeenCalled()
  expect(screen.getByText('Ranger')).toBeDefined()
})

test('a sync error allows cancelling', async () => {
  mocks.sync.mockRejectedValueOnce(new Error('Connection lost'))
  await open()
  fireEvent.click(screen.getByRole('button', { name: 'Sync first' }))
  await screen.findByText('Unable to sync records. Check your connection and try again.')
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(mocks.logout).not.toHaveBeenCalled()
})
