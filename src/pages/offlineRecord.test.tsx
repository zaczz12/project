import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import RecordList from './Records'
import { offlineDb } from '../helper/offlineDb'
import { deleteObservation, getCategories, getObservations, getSites, getStaff, getSpecies } from '../helper/observationsApi'
import { useAuth, type AuthContextValue } from '../auth/AuthContext'
import { ApiError } from '../helper/api'
// import type { AuthUser } from '../auth/api'
import type { ActivityCategory, MonitoringSite, Observation, StaffMember } from '../types/observation'

// Mock setup
vi.mock('../helper/offlineDb', () => ({
  offlineDb: {
    observations: {
      toArray: vi.fn(),
      delete: vi.fn(),
    },
  },
}))

vi.mock('../helper/observationsApi', () => ({
  getObservations: vi.fn(),
  getCategories: vi.fn(),
  getSites: vi.fn(),
  getStaff: vi.fn(),
  getSpecies: vi.fn().mockResolvedValue([]),
  deleteObservation: vi.fn(),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

afterEach(() => {
  cleanup()
})

function renderRecords(state?: { notice: string }) {
  return render(
    <MemoryRouter initialEntries={[{ pathname: '/records', state }]}>
      <RecordList />
    </MemoryRouter>,
  )
}

describe('Records Offline observations and recording', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAuth).mockReturnValue({
			session: null,
			user: { id: '1', name: 'Test' },
			loading: false,
		} as unknown as AuthContextValue)
    vi.mocked(offlineDb.observations.toArray).mockResolvedValue([])
    vi.mocked(getCategories).mockResolvedValue([])
    vi.mocked(getSites).mockResolvedValue([])
    vi.mocked(getStaff).mockResolvedValue([])
    vi.mocked(getSpecies).mockResolvedValue([])
  })

  it('Synced and pending records displaued', async () => {
    vi.mocked(offlineDb.observations.toArray).mockResolvedValue([
      {
        id: 'local-1',
        status: 'complete',
        locationName: 'Site 1',
        createdBy: '1',
        syncStatus: 'pending',
      } as Observation & { syncStatus: 'pending' },
    ])

    vi.mocked(getObservations).mockResolvedValue([
      {
        id: 'server-1',
        status: 'complete',
        locationName: 'Site 2',
      } as Observation,
    ])

    renderRecords()
    await waitFor(() => {
      const records = within(screen.getByRole('list'))
      expect(records.getByText(/Site 1/i)).toBeTruthy()
      expect(records.getByText(/Site 2/i)).toBeTruthy()
    })

    expect(screen.getByText(/Sync Status: pending/i)).toBeTruthy()
    expect(screen.getByText(/Sync Status: synced/i)).toBeTruthy()
  })

  it('Show local records when offline', async () => {
    vi.mocked(offlineDb.observations.toArray).mockResolvedValue([
      { id: 'local-1', status: 'complete', locationName: 'Site 1', createdBy: '1', syncStatus: 'pending' } as Observation & { syncStatus: 'pending' },
    ])
    vi.mocked(getObservations).mockRejectedValue(new Error('Network error'))
    vi.mocked(getCategories).mockRejectedValue(new Error('Network error'))
    renderRecords()

    await waitFor(() => {
      const records = within(screen.getByRole('list'))
      expect(records.getByText(/Site 1/i)).toBeTruthy()
    })

    expect(screen.getByText(/Sync Status: pending/i)).toBeTruthy()
    expect(screen.getByText(/Showing only the records saved on this device/i)).toBeTruthy()
  })
})

describe('Records view, edit and delete (W18DAPPLE-7)', () => {
  const draft = {
    id: 'obs-draft',
    status: 'draft',
    categoryId: 'cat-1',
    siteId: 'site-1',
    locationName: null,
    observedAt: '2026-10-14T09:30:00Z',
    notes: 'Large flock near the weir',
    staffIds: ['user-1'],
    createdAt: '2026-10-14T09:31:00Z',
    updatedAt: '2026-10-14T09:31:00Z',
  } as Observation

  const complete = { ...draft, id: 'obs-complete', status: 'complete', notes: 'Counted 14 egrets' } as Observation

  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAuth).mockReturnValue({ user: { id: '1' }, loading: false } as unknown as AuthContextValue)
    vi.mocked(offlineDb.observations.toArray).mockResolvedValue([])
    vi.mocked(getObservations).mockResolvedValue([draft, complete])
    vi.mocked(getCategories).mockResolvedValue([{ id: 'cat-1', name: 'Bird Survey' } as ActivityCategory])
    vi.mocked(getSites).mockResolvedValue([{ id: 'site-1', name: 'Gingie Reserve' } as MonitoringSite])
    vi.mocked(getStaff).mockResolvedValue([{ id: 'user-1', displayName: 'Test Ranger' } as StaffMember])
    vi.mocked(getSpecies).mockResolvedValue([])
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('shows activity and site names, and labels drafts', async () => {
    renderRecords()

    await waitFor(() => {
      const records = within(screen.getByRole('list'))

      expect(records.getAllByText('Bird Survey')).toHaveLength(2)
      expect(records.getAllByText(/Gingie Reserve/)).toHaveLength(2)
      expect(records.getAllByText('Draft')).toHaveLength(1)
    })
  })

  it('links drafts to be continued and complete records to be edited', async () => {
    renderRecords()

    const continueLink = await screen.findByRole('link', { name: 'Continue draft' })
    expect(continueLink.getAttribute('href')).toBe('/observations/obs-draft/edit')
    expect(screen.getByRole('link', { name: 'Edit' }).getAttribute('href')).toBe('/observations/obs-complete/edit')
  })

  it('shows all recorded information when details are opened', async () => {
    renderRecords()

    fireEvent.click((await screen.findAllByRole('button', { name: 'View details' }))[0])

    expect(screen.getByText('Staff present')).toBeTruthy()
    expect(within(screen.getByRole('list')).getByText('Test Ranger')).toBeTruthy()
    expect(screen.getByText('Last modified')).toBeTruthy()
  })

  it('deletes a synced observation after confirming', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(deleteObservation).mockResolvedValue(undefined)
    renderRecords()

    fireEvent.click((await screen.findAllByRole('button', { name: 'Delete' }))[1])

    await waitFor(() => expect(screen.queryByText('Counted 14 egrets')).toBeNull())
    expect(deleteObservation).toHaveBeenCalledWith('obs-complete')
    expect(screen.getByRole('status').textContent).toBe('Observation deleted.')
  })

  it('does not delete when the warning is cancelled', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(false)
    renderRecords()

    fireEvent.click((await screen.findAllByRole('button', { name: 'Delete' }))[1])

    expect(deleteObservation).not.toHaveBeenCalled()
    expect(screen.getByText('Counted 14 egrets')).toBeTruthy()
  })

  it('deletes a pending record from the device, not the server', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(getObservations).mockResolvedValue([])
    vi.mocked(offlineDb.observations.toArray).mockResolvedValue([
      { ...draft, id: 'local-1', createdBy: '1', syncStatus: 'pending' } as Observation & { syncStatus: 'pending' },
    ])
    renderRecords()

    expect(await screen.findByText(/Sync status: Pending/)).toBeTruthy()
    // Drafts saved on the device can be continued on the device
    expect(screen.getByRole('link', { name: 'Continue draft' }).getAttribute('href')).toBe('/observations/local-1/edit')
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

    await waitFor(() => expect(offlineDb.observations.delete).toHaveBeenCalledWith('local-1'))
    expect(deleteObservation).not.toHaveBeenCalled()
  })

  it('shows the error from the API if delete fails', async () => {
    vi.spyOn(window, 'confirm').mockReturnValue(true)
    vi.mocked(deleteObservation).mockRejectedValue(new ApiError('You can only view or change observations you created.', 403))
    renderRecords()

    fireEvent.click((await screen.findAllByRole('button', { name: 'Delete' }))[1])

    expect((await screen.findByRole('alert')).textContent).toContain('You can only view or change observations you created.')
    expect(screen.getByText('Counted 14 egrets')).toBeTruthy()
  })

  it('shows the confirmation passed from the save page', async () => {
    renderRecords({ notice: 'Observation saved successfully.' })

    expect((await screen.findByRole('status')).textContent).toBe('Observation saved successfully.')
  })
})
