export type CompletionStatus = 'draft' | 'complete'
export type LocationSource = 'gps' | 'manual'

export type FieldOption = {
  value: string
  label: string
}

export type SpeciesOption = {
  id: string
  group: 'bird' | 'turtle' | 'other'
  commonName: string
  scientificName: string | null
  gamilaraayYuwaalaraayName?: string | null
  // Added by someone other than an administrator and not checked yet (W18DAPPLE-22)
  needsReview?: boolean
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
  accuracy: number | null
  source: LocationSource | null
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
  locationAccuracyM?: number
  locationSource: LocationSource | null
  notes: string | null
  staffIds: string[]
  data: Record<string, unknown>
  createdBy: string
  updatedBy: string
  createdAt: string
  updatedAt: string
  version: number
  // Only on the response to an edit that clashed with a change made elsewhere (W18DAPPLE-24)
  conflict?: SyncConflict
}

export type SyncConflict = {
  // Whose edit is now the current version
  kept: 'yours' | 'theirs'
  reviewFlagId: string
  // Names the observation and says what happened, can be shown as is
  message: string
}

// One saved version of an observation. Only supervisors and administrators can see these.
export type HistoryEntry = {
  id: string
  observationId: string
  version: number
  // conflict_copy is an edit that lost a sync conflict and was not applied
  action: 'created' | 'updated' | 'deleted' | 'conflict_copy'
  snapshot: Record<string, unknown>
  changedBy: string
  changedByName: string
  changedAt: string
  recordedAt: string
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
  accuracy?: number
  source: LocationSource | null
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
  locationAccuracyM?: number
  locationSource: LocationSource | null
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
> & {
  // The version the edit was made from, so the server can tell if someone else changed it since
  baseVersion?: number
}