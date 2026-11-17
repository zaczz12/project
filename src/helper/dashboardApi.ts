import { apiRequest } from './api'
import type { SpeciesOption } from '../types/observation'

export type DashboardPeriod = 7 | 30 | 90 | 365

export type DashboardRecord = {
  id: string
  status: 'draft' | 'complete'
  observedAt: string | null
  categoryName: string | null
  place: string | null
  recordedBy: string
}

export type DashboardSummary = {
  days: DashboardPeriod
  // 'own' for Rangers, 'all' for supervisors and administrators
  scope: 'own' | 'all'
  totals: { total: number; complete: number; draft: number }
  // start is a date (YYYY-MM-DD), or a month (YYYY-MM) for the 365 day period
  overTime: { start: string; count: number }[]
  byLocation: { name: string; count: number }[]
  // observations: records the species appears in, individuals: how many were counted
  species: { name: string; observations: number; individuals: number }[]
  recent: DashboardRecord[]
  // flagged is only counted for supervisors and administrators
  attention: {
    drafts: number
    flagged: number
    items: (DashboardRecord & { reason: 'draft' | 'sync_conflict' | 'possible_duplicate' })[]
  }
}

export const getDashboard = (days: DashboardPeriod) =>
  apiRequest<DashboardSummary>(`/dashboard?days=${days}`)

// observations: complete observations the species has been recorded in, over all time
export type DirectorySpecies = Required<SpeciesOption> & { isActive: boolean; observations: number }

// Supervisors and administrators only
export const getSpeciesDirectory = () => apiRequest<DirectorySpecies[]>('/dashboard/species')
