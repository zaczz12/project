import { apiRequest, isNetworkError } from './api'
import { deviceStorageAvailable, offlineDb, type ReferenceKey } from './offlineDb'

import type { ActivityCategory, CreateObservationInput, CreateSpeciesInput, HistoryEntry, MonitoringSite, Observation, CompletionStatus, SpeciesOption, StaffMember, UpdateObservationInput } from '../types/observation'

// Lists for the observation form. Every successful load is copied to the device, and the
// copy is used when the server cannot be reached, so forms can be filled in offline.
async function cachedList<T>(key: ReferenceKey, path: string): Promise<T[]> {
  if (!deviceStorageAvailable) return apiRequest<T[]>(path)

  // Known to be offline: use the copy straight away instead of waiting for the request to fail
  if (!navigator.onLine) {
    const cached = await offlineDb.reference.get(key).catch(() => undefined)
    if (cached) return cached.items as T[]
  }

  try {
    const items = await apiRequest<T[]>(path)
    await offlineDb.reference.put({ key, items, savedAt: new Date().toISOString() }).catch(() => {})
    return items
  } catch (err) {
    if (!isNetworkError(err)) throw err
    const cached = await offlineDb.reference.get(key).catch(() => undefined)
    if (cached) return cached.items as T[]
    throw err
  }
}

export const getCategories = () =>
  cachedList<ActivityCategory>('categories', '/categories')

export const getSites = () =>
  cachedList<MonitoringSite>('sites', '/sites')

export const getStaff = () =>
  cachedList<StaffMember>('staff', '/staff')

export const getSpecies = () =>
  apiRequest<SpeciesOption[]>('/species')

// The current user's observations, most recently edited first. ?status=draft or ?status=complete filters them
export const getObservations = (status?: CompletionStatus) =>
  apiRequest<Observation[]>(`/observations${status ? `?status=${status}` : ''}`)

// One observation, with everything recorded for it
export const getObservation = (id: string) =>
  apiRequest<Observation>(`/observations/${encodeURIComponent(id)}`)

// Saves a new observation (draft or complete). Returns 201, or 200 if this ID was already uploaded
export const createObservation = (body: CreateObservationInput) =>
  apiRequest<Observation>('/observations', {
    method: 'POST',
    body: JSON.stringify(body),
  })

export const createSpecies = (body: CreateSpeciesInput) =>
  apiRequest<SpeciesOption>('/species', {
    method: 'POST',
    body: JSON.stringify(body),
  })

// Edits an observation. Only the fields sent are changed. Also used to finish a draft
export const updateObservation = (id: string, body: UpdateObservationInput) =>
  apiRequest<Observation>(
    `/observations/${encodeURIComponent(id)}`,
    {
      method: 'PATCH',
      body: JSON.stringify(body),
    },
  )

// Every saved version of an observation, oldest first. Supervisors and administrators only
export const getObservationHistory = (id: string) =>
  apiRequest<HistoryEntry[]>(`/observations/${encodeURIComponent(id)}/history`)

// Deletes an observation (soft delete). Returns 204
export const deleteObservation = (id: string) =>
  apiRequest<void>(
    `/observations/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
  )