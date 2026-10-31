import { apiRequest } from './api'

import type { ActivityCategory, CreateObservationInput, MonitoringSite, Observation, CompletionStatus, SpeciesOption, StaffMember, UpdateObservationInput, CreateSpeciesInput } from '../types/observation'

export const getCategories = () =>
  apiRequest<ActivityCategory[]>('/categories')

export const getSites = () =>
  apiRequest<MonitoringSite[]>('/sites')

export const getStaff = () =>
  apiRequest<StaffMember[]>('/staff')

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

// Deletes an observation (soft delete). Returns 204
export const deleteObservation = (id: string) =>
  apiRequest<void>(
    `/observations/${encodeURIComponent(id)}`,
    {
      method: 'DELETE',
    },
  )