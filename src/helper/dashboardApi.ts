import { apiRequest } from './api'

export type DashboardPeriod = 7 | 30 | 90 | 365

export type DashboardSummary = {
  days: DashboardPeriod
  // 'own' for Rangers, 'all' for supervisors and administrators
  scope: 'own' | 'all'
  totals: { total: number; complete: number; draft: number }
  // start is a date (YYYY-MM-DD), or a month (YYYY-MM) for the 365 day period
  overTime: { start: string; count: number }[]
  byLocation: { name: string; count: number }[]
  recent: {
    id: string
    status: 'draft' | 'complete'
    observedAt: string | null
    categoryName: string | null
    place: string | null
    recordedBy: string
  }[]
}

export const getDashboard = (days: DashboardPeriod) =>
  apiRequest<DashboardSummary>(`/dashboard?days=${days}`)
