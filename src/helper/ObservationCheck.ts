import type { ObservationForm } from '../types/observation'

export function localDateTime(date = new Date()): string {
  const local = new Date(
    date.getTime() - date.getTimezoneOffset() * 60_000
  )

  return local.toISOString().slice(0, 16)
}

export function emptyObservation(
  category = ''
): ObservationForm {
  return {
    category,
    observedAt: localDateTime(),
    userIds: [],
    locationId: '',
    locationName: '',
    notes: ''
  }
}


// export function validateObservation(
//   form: ObservationForm
// ): string | null {
//   if (!form.category) {
//     return 'Select an activity category.'
//   }

//   if (
//     !form.observedAt ||
//     Number.isNaN(new Date(form.observedAt).getTime())
//   ) {
//     return 'Enter a valid date and time.'
//   }

//   if (form.userIds.length === 0) {
//     return 'Select at least one staff member.'
//   }
//   return null
// }
