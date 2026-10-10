import type {
  ActivityCategory,
  Location,
  User
} from '../types/observation'

export const currentUser: User = {
  id: 'user-001',
  name: 'Ranger 1 (you)'
}

export const allUsers: User[] = [
  currentUser,
  { id: 'user-002', name: 'Ranger 2' },
  { id: 'user-003', name: 'Ranger 3' }
]

export const locations: Location[] = [
  { id: 'location-001', name: 'Location 1' },
  { id: 'location-002', name: 'Location 2' },
  { id: 'location-003', name: 'Location 3' }
]

export const activityCategories: ActivityCategory[] = [
  {
    id: 'bird',
    name: 'Bird Survey',
    description: 'Record a bird-related observation'
  },
  {
    id: 'turtle',
    name: 'Turtle Conservation',
    description: 'Record a turtle-related observation'
  }
]

export function categoryName(id: string) {
  return activityCategories.find(
    (category) => category.id === id
  )?.name ?? 'Uncategorised observation'
}