// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import CategoryEditor from './CategoryEditor'
import { getCategories } from '../helper/observationsApi'
import { deviceCategories, saveCategory } from '../helper/categories'
import type { ActivityCategory } from '../types/observation'
import AuthProvider from '../auth/AuthProvider'

vi.mock('../helper/observationsApi', () => ({ getCategories: vi.fn() }))
vi.mock('../helper/categories', () => ({ deviceCategories: vi.fn(), saveCategory: vi.fn() }))
const bird: ActivityCategory = { id: 'bird', name: 'Bird Survey', description: null, isBuiltIn: true, version: 1, categoryVersionId: 'v1', fields: [{ key: 'count', label: 'Bird count', type: 'number', required: true }] }
const admin = { id: 'test_administrator', username: 'sup', displayName: 'Super', role: 'administrator', mustChangePassword: false }

beforeEach(() => {
  vi.mocked(getCategories).mockResolvedValue([bird])
  vi.mocked(deviceCategories).mockResolvedValue([])
  vi.mocked(saveCategory).mockImplementation(async (input) => input)
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  localStorage.clear()
  vi.resetAllMocks()
})

function page(path = '/categories/new', role = 'administrator', ) {
  const me = { ...admin, role }
  const fetchMock = vi.fn(async (url: string, init: RequestInit = {}) => {
    const route = `${init.method ?? 'GET'} ${url}`
    if (route === 'GET /api/auth/me') return Response.json({ user: me, expiresAt: '2026-12-01T00:00:00.000Z' })
    return Response.json([], { status: 200 })
  })
  vi.stubGlobal('fetch', fetchMock)
  render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/categories/new" element={<CategoryEditor />} />
          <Route path="/categories/:id/edit" element={<CategoryEditor />} />
          <Route path="/new-observation" element={<p>Activity list</p>} />
        </Routes>
      </MemoryRouter>
    </AuthProvider>,
  )
  return fetchMock
}

test('Try to open category editor as a ranger', async () => {
  page('/categories/bird/edit','ranger')

  expect(await screen.findByText('Only administrators and supervisors can create or edit activity categories.')).toBeDefined()
  expect(screen.queryByLabelText(/Category name/)).toBeNull()
})

test('copies template fields, permits removal and saves a separate schema with fixed core fields', async () => {
  page()
  await screen.findByLabelText('Starting template')
  expect(screen.getByText('Staff present')).toBeDefined()
  fireEvent.change(screen.getByLabelText(/Category name/), { target: { value: 'Wetland survey' } })
  fireEvent.change(screen.getByLabelText('Starting template'), { target: { value: 'bird' } })
  expect((screen.getByLabelText('Field label') as HTMLInputElement).value).toBe('Bird count')
  fireEvent.click(screen.getByRole('button', { name: 'Remove field 1' }))
  fireEvent.click(screen.getByRole('button', { name: 'Add field' }))
  fireEvent.change(screen.getByLabelText('Field label'), { target: { value: 'Water level' } })
  fireEvent.click(screen.getByLabelText('Required field'))
  fireEvent.click(screen.getByRole('button', { name: 'Save category' }))
  await screen.findByText('Activity list')
  const saved = vi.mocked(saveCategory).mock.calls[0][0]
  expect(saved.id).not.toBe(bird.id)
  expect(saved.fields[0]).toMatchObject({ label: 'Water level', required: true })
  expect(bird.fields[0].label).toBe('Bird count')
})
test('duplicate names ignore casing and whitespace', async () => {
  page()
  await screen.findByLabelText('Starting template')
  fireEvent.change(screen.getByLabelText(/Category name/), { target: { value: ' bird survey ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save category' }))
  expect((await screen.findByRole('alert')).textContent).toContain('already exists')
  expect(saveCategory).not.toHaveBeenCalled()
})
test('archiving writes a new version without modifying the previous definition', async () => {
  page('/categories/bird/edit', 'administrator')
  fireEvent.click(await screen.findByRole('button', { name: 'Archive category' }))
  await waitFor(() => expect(saveCategory).toHaveBeenCalled())
  expect(vi.mocked(saveCategory).mock.calls[0][0]).toMatchObject({ id: bird.id, baseVersion: 1, version: 2, isArchived: true })
  expect(bird.version).toBe(1)
})
