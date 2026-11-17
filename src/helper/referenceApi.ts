import { apiRequest } from './api'
import type { MonitoringSite, SpeciesOption } from '../types/observation'

// Managing the species and site lists used by the observation form (W18DAPPLE-22).
// Administrators only, except adding a species, which anyone can do from the form.

export type SpeciesGroup = SpeciesOption['group']

export const GROUP_LABELS: Record<SpeciesGroup, string> = { bird: 'Bird', turtle: 'Turtle', other: 'Other' }

export type ManagedSpecies = Required<SpeciesOption> & {
  isActive: boolean
  createdBy: string | null
  createdByName: string | null
  createdAt: string
  updatedAt: string
}

export type ManagedSite = MonitoringSite & {
  isActive: boolean
  createdAt: string
  updatedAt: string
}

export type SpeciesFields = {
  commonName: string
  group: SpeciesGroup
  scientificName: string | null
  gamilaraayYuwaalaraayName: string | null
}

export type SpeciesChanges = Partial<SpeciesFields> & { isActive?: boolean; needsReview?: false }

export type SiteFields = {
  name: string
  description: string | null
  latitude: number | null
  longitude: number | null
}

export type SiteChanges = Partial<SiteFields> & { isActive?: boolean }

export const listAllSpecies = () => apiRequest<ManagedSpecies[]>('/species/all')

// Returns the existing species if the name is already in the group
export const addSpecies = (fields: SpeciesFields) =>
  apiRequest<SpeciesOption>('/species', { method: 'POST', body: JSON.stringify(fields) })

export const updateSpecies = (id: string, changes: SpeciesChanges) =>
  apiRequest<ManagedSpecies>(`/species/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(changes) })

export const listAllSites = () => apiRequest<ManagedSite[]>('/sites/all')

export const addSite = (fields: SiteFields) =>
  apiRequest<ManagedSite>('/sites', { method: 'POST', body: JSON.stringify(fields) })

export const updateSite = (id: string, changes: SiteChanges) =>
  apiRequest<ManagedSite>(`/sites/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(changes) })
