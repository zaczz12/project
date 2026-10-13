export type CompletionStatus = 'draft' | 'submitted'

export type User = {
  id: string
  name: string
}

export type Location = {
  id: string
  name: string
}

export type ActivityCategory = {
  id: string
  name: string
  description: string
}

export type ObservationForm = {
  category: string
  observedAt: string
  userIds: string[]
  locationId: string
  locationName: string
  longitude?: number
  latitude?: number
  notes: string
}

export type Observation = ObservationForm & {
  id: string
  completionStatus: CompletionStatus
  syncStatus: 'pending'
  createdBy: string
  createdAt: string
  updatedAt: string
}

export type ObservationStore = {
  records: Observation[]
  confirmation: string
  clearConfirmation: () => void
  findObservation: (id: string) => Observation | undefined
  saveObservation: (
    values: ObservationForm,
    status: CompletionStatus,
    id?: string
  ) => Observation
}