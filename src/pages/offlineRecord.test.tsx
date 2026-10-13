import { render, screen, waitFor } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import RecordList from './Records'
import { offlineDb } from '../helper/offlineDb'
import { getObservations } from '../helper/observationsApi'
import { useAuth } from '../auth/AuthContext'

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
      user: { id: '1', name: 'Test' },
      loading: false,
    } as any)
  })

  it('Synced and pending records displaued', async () => {
    vi.mocked(offlineDb.observations.toArray).mockResolvedValue([
      {
        id: 'local-1',
        status: 'complete',
        locationName: 'Site 1',
        syncStatus: 'pending',
      } as any,
    ])

    vi.mocked(getObservations).mockResolvedValue([
      {
        id: 'server-1',
        status: 'complete',
        locationName: 'Site 2',
      } as any,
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