export type CompletionStatus = 'draft' | 'complete' | 'unsynced draft' | 'unsynced complete'

export type FieldOption = {
  value: string
  label: string
}

export type SpeciesOption = {
  id: string
  group: 'bird' | 'turtle' | 'other'
  commonName: string
  scientificName: string | null
}

export type FieldDefinition = {
  key: string
  label: string
  type: 'text' | 'number' | 'boolean' | 'select' | 'date' | 'time' | 'photo' | 'species' | 'group'
  required?: boolean
  requiredWhen?: { field: string; equals: string }
  min?: number
  max?: number
  unit?: string
  options?: FieldOption[]
  speciesGroup?: 'bird' | 'turtle' | 'other'
  repeatable?: boolean
  fields?: FieldDefinition[]
}

export type ActivityCategory = {
  id: string
  name: string
  description: string | null
  isBuiltIn: boolean
  categoryVersionId: string
  version: number
  fields: FieldDefinition[]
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
  data: Record<string, unknown>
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

export type CreateSpeciesInput = {
  commonName: string
  group: 'bird' | 'turtle' | 'other'
}

export type UpdateObservationInput = Partial<
  Omit<CreateObservationInput, 'id' | 'createdAt'>
>