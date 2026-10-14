export type CompletionStatus = 'draft' | 'complete' | 'unsynced draft' | 'unsynced complete'

export type ActivityCategory = {
  id: string
  name: string
  description: string | null
  isBuiltIn: boolean
  categoryVersionId: string
  version: number
  fields: unknown
}

export type StaffMember = {
  id: string
  displayName: string
  role: 'ranger' | 'supervisor' | 'administrator'
}

export type MonitoringSite = {
  id: string
  name: string
  description: string | null
  latitude: number | null
  longitude: number | null
}

export type Observation = {
  id: string
  status: CompletionStatus
  categoryId: string | null
  categoryVersionId: string | null
  observedAt: string | null
  siteId: string | null
  locationName: string | null
  latitude?: number
  longitude?: number
  notes: string | null
  staffIds: string[]
  data: Record<string, unknown>
  createdBy: string
  updatedBy: string
  createdAt: string
  updatedAt: string
  version: number
}

export type ObservationForm = {
  categoryId: string | null
  categoryVersionId: string | null
  observedAt: string
  staffIds: string[]
  siteId: string | null
  locationName: string
  latitude?: number
  longitude?: number
  notes: string
}

export type CreateObservationInput = {
  id: string
  status: CompletionStatus
  categoryId: string | null
  categoryVersionId: string | null
  observedAt: string | null
  staffIds: string[]
  siteId: string | null
  locationName: string | null
  latitude?: number
  longitude?: number
  notes: string | null
  data: Record<string, unknown>
  createdAt: string
  updatedAt: string
}

export type UpdateObservationInput = Partial<
  Omit<CreateObservationInput, 'id' | 'createdAt'>
>