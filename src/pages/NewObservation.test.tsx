// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { ActivityCategory } from '../types/observation'
import { getCategories, getSites, getStaff } from '../helper/observationsApi'
import NewObservation from './NewObservation'
import AuthProvider from '../auth/AuthProvider'

vi.mock('../helper/observationsApi', () => ({ getCategories: vi.fn(), getSites: vi.fn(), getStaff: vi.fn() }))
const mockGetCategories = vi.mocked(getCategories)

beforeEach(() => {
  vi.mocked(getSites).mockResolvedValue([])
  vi.mocked(getStaff).mockResolvedValue([])
})

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

test('loads sites and staff in the background so they are on the device for offline forms', async () => {
  mockGetCategories.mockResolvedValue([])
  renderPage()

  await screen.findByText('No activities set up yet.')
  expect(getSites).toHaveBeenCalled()
  expect(getStaff).toHaveBeenCalled()
})

function category(id: string, name: string, description: string | null): ActivityCategory {
  return { id, name, description, isBuiltIn: true, categoryVersionId: `${id}-v1`, version: 1, fields: [] }
}

function renderPage() {
  render(
    <AuthProvider>
      <MemoryRouter>
        <NewObservation/>
      </MemoryRouter>
    </AuthProvider>
  )
}

test('shows each category as a link to its form', async () => {
  mockGetCategories.mockResolvedValue([
    category('bird', 'Bird Survey', 'Record bird sightings at a survey site'),
    category('nest', 'Turtle Nest Protection', null),
  ])
  renderPage()

  const bird = await screen.findByRole('link', { name: /^Bird Survey/ })
  expect(bird.getAttribute('href')).toBe('/observations/new/bird')
  expect(screen.getByText('Record bird sightings at a survey site')).toBeDefined()
  expect(screen.getByRole('link', { name: /^Turtle Nest Protection/ }).getAttribute('href')).toBe(
    '/observations/new/nest',
  )
})

test('always offers to start a draft without choosing an activity', async () => {
  mockGetCategories.mockResolvedValue([])
  renderPage()

  expect(await screen.findByText('No activities set up yet.')).toBeDefined()
  expect(screen.getByRole('link', { name: /Start a draft/ }).getAttribute('href')).toBe(
    '/observations/new/unspecified',
  )
})

test('shows an error with a working Try again button', async () => {
  mockGetCategories
    .mockRejectedValueOnce(new Error('No internet connection'))
    .mockResolvedValueOnce([category('bird', 'Bird Survey', null)])
  renderPage()

  expect(await screen.findByRole('alert')).toBeDefined()
  expect(screen.getByText('Activities could not be loaded.')).toBeDefined()

  fireEvent.click(screen.getByRole('button', { name: /Try again/ }))

  expect(await screen.findByRole('link', { name: /^Bird Survey/ })).toBeDefined()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(mockGetCategories).toHaveBeenCalledTimes(2)
})
