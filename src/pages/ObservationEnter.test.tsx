// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest'
import { useAuth, type AuthContextValue } from '../auth/AuthContext'
import { ApiError } from '../helper/api'
import {
  createObservation,
  getCategories,
  getObservation,
  getObservationHistory,
  getSites,
  getStaff,
  getSpecies,
  updateObservation,
} from '../helper/observationsApi'
import { offlineDb, type offlineObservation } from '../helper/offlineDb'
import type { ActivityCategory, MonitoringSite, Observation, StaffMember } from '../types/observation'
import ObservationEnter, { NOT_ON_DEVICE_MESSAGE } from './ObservationEnter'

vi.mock('../helper/observationsApi', () => ({
  createObservation: vi.fn(),
  getCategories: vi.fn(),
  getObservation: vi.fn(),
  getObservationHistory: vi.fn(),
  getSites: vi.fn(),
  getSpecies: vi.fn(),
  getStaff: vi.fn(),
  updateObservation: vi.fn(),
}))

vi.mock('../helper/offlineDb', () => ({
  offlineDb: {
    photos: { where: () => ({ equals: () => ({ toArray: async () => [] }) }) }, observations: { get: vi.fn(), put: vi.fn() } },
}))

vi.mock('../auth/AuthContext', () => ({ useAuth: vi.fn() }))

const birdSurvey = {
  id: 'cat-bird',
  name: 'Bird Survey',
  description: null,
  isBuiltIn: true,
  categoryVersionId: 'cat-bird-v1',
  version: 1,
  fields: [],
} as ActivityCategory
const site = { id: 'site-1', name: 'Bird Survey Site 1' } as MonitoringSite
const ranger = { id: 'user-1', displayName: 'Test Ranger', role: 'ranger' } as StaffMember

// Stands in for the Records page and shows the message passed to it
function RecordsPage() {
  const notice = (useLocation().state as { notice?: string } | null)?.notice
  return <p>Records page: {notice}</p>
}

function renderAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/observations/new/:category" element={<ObservationEnter />} />
        <Route path="/observations/:id/edit" element={<ObservationEnter />} />
        <Route path="/records" element={<RecordsPage />} />
      </Routes>
    </MemoryRouter>,
  )
}

function setOnline(online: boolean) {
  vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(online)
}

// Fills in everything a complete observation needs (the category comes from the URL)
async function fillRequiredFields() {
  fireEvent.click(await screen.findByRole('checkbox', { name: 'Test Ranger' }))
  fireEvent.change(screen.getByDisplayValue('Choose a site'), { target: { value: 'site-1' } })
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(useAuth).mockReturnValue({ user: { id: 'user-1' }, loading: false } as unknown as AuthContextValue)
  vi.mocked(getCategories).mockResolvedValue([birdSurvey])
  vi.mocked(getSites).mockResolvedValue([site])
  vi.mocked(getSpecies).mockResolvedValue([])
  vi.mocked(getStaff).mockResolvedValue([ranger])
  vi.mocked(offlineDb.observations.get).mockResolvedValue(undefined)
  vi.mocked(offlineDb.observations.put).mockResolvedValue('saved')
  setOnline(true)
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

describe('filling in a new observation offline (W18DAPPLE-20)', () => {
  test('a complete observation is saved on the device as Pending, not sent to the server', async () => {
    setOnline(false)
    renderAt('/observations/new/cat-bird')
    await fillRequiredFields()

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText(/Observation saved on this device/)).toBeTruthy()
    expect(createObservation).not.toHaveBeenCalled()
    expect(offlineDb.observations.put).toHaveBeenCalledWith(
      expect.objectContaining({
        status: 'complete',
        syncStatus: 'pending',
        categoryId: 'cat-bird',
        categoryVersionId: 'cat-bird-v1',
        siteId: 'site-1',
        staffIds: ['user-1'],
        createdBy: 'user-1',
      }),
    )
  })

  test('a complete observation with missing fields is not saved, online or offline', async () => {
    setOnline(false)
    renderAt('/observations/new/cat-bird')
    await screen.findByRole('button', { name: 'Submit' })

    fireEvent.change(screen.getByLabelText('Latitude'), { target: { value: '-91' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Select at least one staff member.\nChoose a monitoring site or enter a location name.\nLatitude must be within the range of -90 and 90.',
    )
    expect(offlineDb.observations.put).not.toHaveBeenCalled()
  })

  test('a draft can be saved offline with nothing filled in', async () => {
    setOnline(false)
    renderAt('/observations/new/unspecified')

    fireEvent.click(await screen.findByRole('button', { name: 'Save Draft' }))

    expect(await screen.findByText(/Draft saved on this device/)).toBeTruthy()
    expect(offlineDb.observations.put).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'draft', categoryId: null, syncStatus: 'pending' }),
    )
  })

  test('with weak signal the upload fails and the observation is kept on the device', async () => {
    vi.mocked(createObservation).mockRejectedValue(new TypeError('Failed to fetch'))
    renderAt('/observations/new/cat-bird')
    await fillRequiredFields()

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText(/Observation saved on this device/)).toBeTruthy()
    expect(createObservation).toHaveBeenCalledTimes(1)
    // The same ID is used on the device, so a later upload cannot create a duplicate
    const sentId = vi.mocked(createObservation).mock.calls[0][0].id
    expect(vi.mocked(offlineDb.observations.put).mock.calls[0][0].id).toBe(sentId)
  })

  test('a 500 from the API (database unreachable) keeps the observation on the device', async () => {
    vi.mocked(createObservation).mockRejectedValue(new ApiError('Something went wrong. Please try again.', 500))
    renderAt('/observations/new/cat-bird')
    await fillRequiredFields()

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText(/Observation saved on this device/)).toBeTruthy()
    expect(offlineDb.observations.put).toHaveBeenCalledWith(expect.objectContaining({ syncStatus: 'pending' }))
  })

  test('the lists still fill the form offline (they come from the device copy)', async () => {
    setOnline(false)
    renderAt('/observations/new/cat-bird')

    expect(await screen.findByRole('checkbox', { name: 'Test Ranger' })).toBeTruthy()
    expect(screen.getByRole('option', { name: 'Bird Survey Site 1' })).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Bird Survey' })).toBeTruthy()
  })
})

describe('saving online', () => {
  test('a complete observation is sent to the server', async () => {
    vi.mocked(createObservation).mockResolvedValue({} as never)
    renderAt('/observations/new/cat-bird')
    await fillRequiredFields()

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText(/Observation saved successfully/)).toBeTruthy()
    expect(offlineDb.observations.put).not.toHaveBeenCalled()
  })

  test('a draft without an activity is sent to the server when online', async () => {
    vi.mocked(createObservation).mockResolvedValue({} as never)
    renderAt('/observations/new/unspecified')

    fireEvent.click(await screen.findByRole('button', { name: 'Save Draft' }))

    expect(await screen.findByText(/Draft saved successfully/)).toBeTruthy()
    expect(createObservation).toHaveBeenCalledWith(expect.objectContaining({ status: 'draft', categoryId: null }))
    expect(offlineDb.observations.put).not.toHaveBeenCalled()
  })

  test('an error from the server is shown and nothing is saved on the device', async () => {
    vi.mocked(createObservation).mockRejectedValue(new ApiError('Choose a monitoring site.', 400))
    renderAt('/observations/new/cat-bird')
    await fillRequiredFields()

    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect((await screen.findByRole('alert')).textContent).toBe('Choose a monitoring site.')
    expect(offlineDb.observations.put).not.toHaveBeenCalled()
  })
})

describe('continuing an observation saved on the device', () => {
  const pendingDraft: offlineObservation = {
    id: 'local-1',
    status: 'draft',
    categoryId: null,
    categoryVersionId: null,
    observedAt: '2026-10-14T09:30:00.000Z',
    siteId: null,
    locationName: 'River bend',
    locationSource: 'manual',
    notes: 'Started in the field',
    staffIds: [],
    data: {},
    createdBy: 'user-1',
    updatedBy: 'user-1',
    createdAt: '2026-10-14T09:31:00.000Z',
    updatedAt: '2026-10-14T09:31:00.000Z',
    version: 1,
    syncStatus: 'pending',
  }

  test('opens from the device and finishes it there, keeping its ID and creation time', async () => {
    vi.mocked(offlineDb.observations.get).mockResolvedValue(pendingDraft)
    renderAt('/observations/local-1/edit')

    expect(await screen.findByText(/saved on this device and has not been uploaded/)).toBeTruthy()
    expect(screen.getByDisplayValue('River bend')).toBeTruthy()
    expect(getObservation).not.toHaveBeenCalled()

    fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'cat-bird' } })
    fireEvent.click(screen.getByRole('checkbox', { name: 'Test Ranger' }))
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))

    expect(await screen.findByText(/Observation saved on this device/)).toBeTruthy()
    expect(updateObservation).not.toHaveBeenCalled()
    expect(createObservation).not.toHaveBeenCalled()
    expect(offlineDb.observations.put).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 'local-1',
        createdAt: '2026-10-14T09:31:00.000Z',
        status: 'complete',
        categoryId: 'cat-bird',
        locationName: 'River bend',
        syncStatus: 'pending',
      }),
    )
  })
})

describe('editing an uploaded observation without a connection', () => {
  test('one that is not on the device cannot be opened, instead of showing a blank form', async () => {
    vi.mocked(getObservation).mockRejectedValue(new TypeError('Failed to fetch'))
    renderAt('/observations/server-1/edit')

    expect((await screen.findByRole('alert')).textContent).toBe(NOT_ON_DEVICE_MESSAGE)
    expect(screen.queryByRole('button', { name: 'Submit' })).toBeNull()
  })

  test('changes are kept on the device as an edit if the connection drops while editing', async () => {
    vi.mocked(getObservation).mockResolvedValue({
      ...{ id: 'server-1', status: 'draft', categoryId: 'cat-bird', categoryVersionId: 'cat-bird-v1' },
      observedAt: '2026-10-14T09:30:00.000Z',
      siteId: 'site-1',
      locationName: null,
      locationSource: null,
      notes: null,
      staffIds: ['user-1'],
      data: {},
      createdBy: 'user-1',
      updatedBy: 'user-1',
      createdAt: '2026-10-14T09:31:00.000Z',
      updatedAt: '2026-10-14T09:31:00.000Z',
      version: 1,
    })
    vi.mocked(updateObservation).mockRejectedValue(new TypeError('Failed to fetch'))
    renderAt('/observations/server-1/edit')

    fireEvent.click(await screen.findByRole('button', { name: 'Submit' }))

    expect(await screen.findByText(/Changes saved on this device/)).toBeTruthy()
    expect(offlineDb.observations.put).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'server-1', createdAt: '2026-10-14T09:31:00.000Z', baseVersion: 1, syncStatus: 'pending' }),
    )
  })
})

describe('edits made somewhere else at the same time (W18DAPPLE-24)', () => {
  const uploaded: Observation = {
    id: 'server-1',
    status: 'complete',
    categoryId: 'cat-bird',
    categoryVersionId: 'cat-bird-v1',
    observedAt: '2026-10-14T09:30:00.000Z',
    siteId: 'site-1',
    locationName: null,
    locationSource: 'manual',
    notes: null,
    staffIds: ['user-1'],
    data: {},
    createdBy: 'user-1',
    updatedBy: 'user-1',
    createdAt: '2026-10-14T09:31:00.000Z',
    updatedAt: '2026-10-14T09:31:00.000Z',
    version: 3,
  }

  function loginAs(role: string) {
    vi.mocked(useAuth).mockReturnValue({ user: { id: 'user-1', role }, loading: false } as unknown as AuthContextValue)
  }

  beforeEach(() => {
    vi.mocked(getObservation).mockResolvedValue(uploaded)
    vi.mocked(getObservationHistory).mockResolvedValue([])
  })

  test('the edit is sent with the version that was opened', async () => {
    vi.mocked(updateObservation).mockResolvedValue({ ...uploaded, version: 4 })
    renderAt('/observations/server-1/edit')

    fireEvent.click(await screen.findByRole('button', { name: 'Submit' }))

    await screen.findByText(/Observation saved successfully/)
    expect(updateObservation).toHaveBeenCalledWith('server-1', expect.objectContaining({ baseVersion: 3 }))
  })

  test('the conflict message from the server is shown instead of "saved successfully"', async () => {
    const message = 'The Bird Survey observation at Bird Survey Site 1 on 14 Oct 2026 was changed by someone else after you edited it, so their changes were kept.'
    vi.mocked(updateObservation).mockResolvedValue({
      ...uploaded,
      conflict: { kept: 'theirs', reviewFlagId: 'flag-1', message },
    })
    renderAt('/observations/server-1/edit')

    fireEvent.click(await screen.findByRole('button', { name: 'Submit' }))

    expect(await screen.findByText(`Records page: ${message}`)).toBeTruthy()
  })

  test.each(['supervisor', 'administrator'])('a %s can see the edit history', async (role) => {
    loginAs(role)
    vi.mocked(getObservationHistory).mockResolvedValue([
      {
        id: 'h-1',
        observationId: 'server-1',
        version: 1,
        action: 'created',
        snapshot: {},
        changedBy: 'user-1',
        changedByName: 'Test Ranger',
        changedAt: '2026-10-14T09:31:00.000Z',
        recordedAt: '2026-10-14T09:31:05.000Z',
      },
      {
        id: 'h-2',
        observationId: 'server-1',
        version: 1,
        action: 'conflict_copy',
        snapshot: {},
        changedBy: 'user-2',
        changedByName: 'Other Ranger',
        changedAt: '2026-10-14T10:00:00.000Z',
        recordedAt: '2026-10-14T12:00:00.000Z',
      },
    ])
    renderAt('/observations/server-1/edit')

    expect(await screen.findByText('Edit history')).toBeTruthy()
    expect(await screen.findByText('Version 1: Created')).toBeTruthy()
    expect(screen.getByText('Version 1: Not kept (sync conflict)')).toBeTruthy()
    expect(screen.getByText(/^Other Ranger,/)).toBeTruthy()
    expect(getObservationHistory).toHaveBeenCalledWith('server-1')
  })

  test('a ranger cannot see the edit history', async () => {
    loginAs('ranger')
    renderAt('/observations/server-1/edit')

    await screen.findByRole('button', { name: 'Submit' })
    expect(screen.queryByText('Edit history')).toBeNull()
    expect(getObservationHistory).not.toHaveBeenCalled()
  })
})
