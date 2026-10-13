import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import RecordList from './pages/Records'
import { offlineDb } from './helper/offlineDb'
import { getObservations } from './helper/observationsApi'
import { useAuth, type AuthContextValue } from './auth/AuthContext'
// import type { AuthUser } from '../auth/api'
import type { Observation } from './types/observation'

// Mock setup
vi.mock('../helper/offlineDb', () => ({
  offlineDb: {
    observations: {
      toArray: vi.fn(),
    },
  },
}))

vi.mock('../helper/observationsApi', () => ({
  getObservations: vi.fn(),
}))

vi.mock('../auth/AuthContext', () => ({
  useAuth: vi.fn(),
}))

describe('Records Offline observations and recording', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.mocked(useAuth).mockReturnValue({
			session: null,
			user: { id: '1', name: 'Test' },
			loading: false,
		} as unknown as AuthContextValue)
  })

  it('Synced and pending records displaued', async () => {
    vi.mocked(offlineDb.observations.toArray).mockResolvedValue([
      {
        id: 'local-1',
        status: 'complete',
        locationName: 'Site 1',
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

    render(<RecordList />)
    await waitFor(() => {
      expect(screen.getByText(/Site 1/i)).toBeTruthy()
      expect(screen.getByText(/Site 2/i)).toBeTruthy()
    })

    expect(screen.getByText(/Sync Status: pending/i)).toBeTruthy()
    expect(screen.getByText(/Sync Status: synced/i)).toBeTruthy()
  })

  it('Show local records when offline', async () => {
    vi.mocked(getObservations).mockRejectedValue(new Error('Network error'))
    render(<RecordList />)

    await waitFor(() => {
      expect(screen.getByText(/Site 1/i)).toBeTruthy()
    })

    expect(screen.getByText(/Sync Status: pending/i)).toBeTruthy()
  })
})