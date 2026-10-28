import type { FieldDefinition, FieldOption } from '../../src/types/observation.ts'

// Sample reference data for development and testing, loaded by `npm run db:seed`.
//
// Every record has a fixed ID so the seed can be run again without creating duplicates.
// Sites, species and the turtle options are placeholders until the client provides the
// real lists. Gamilaraay/Yuwaalaraay names are left empty until the Rangers provide them.
//
// Category versions are never changed once observations use them. To change a built-in
// form, add a new version with the next version number instead of editing an existing one.

// Seeded records are attributed to these existing accounts. No users are created.
export const SEED_CATEGORY_OWNER = 'admin1'
export const SEED_OBSERVATION_OWNER = 'carlson'

// export type FieldOption = { value: string; label: string }

// // One field in a category's form. Common fields (date and time, staff present, location,
// // photos and notes) are columns on every observation, so they are not listed here.
// export type FieldDefinition = {
//   key: string
//   label: string
//   type: 'text' | 'number' | 'boolean' | 'select' | 'date' | 'time' | 'photo' | 'species' | 'group'
//   required?: boolean
//   // Required only when another field in the same section has this value
//   requiredWhen?: { field: string; equals: string }
//   min?: number
//   max?: number
//   unit?: string
//   options?: FieldOption[]
//   speciesGroup?: 'bird' | 'turtle' | 'other'
//   // For groups: the Ranger can add the group more than once (e.g. several birds)
//   repeatable?: boolean
//   fields?: FieldDefinition[]
// }

export const SEED_SITES = [
  { id: '3d1681f1-8665-4014-8616-c4c959f2aa0c', name: 'Bird Survey Site 1', latitude: -30.0158, longitude: 148.1029 },
  { id: '0b5ca4ff-c105-4e29-b09e-48d35c483e25', name: 'Bird Survey Site 2', latitude: -30.0312, longitude: 148.1274 },
  { id: 'f55137a7-feb4-4920-9c5a-6933beffdb8f', name: 'Bird Survey Site 3', latitude: -30.0467, longitude: 148.0951 },
  { id: '45d42fbd-9559-4e42-b86e-3247f18df20e', name: 'Bird Survey Site 4', latitude: -29.9983, longitude: 148.1402 },
  { id: 'c7299c3c-215e-487b-bf43-a491da9f2d9d', name: 'Bird Survey Site 5', latitude: -30.0621, longitude: 148.1518 },
  { id: '093808d3-84dc-4f4e-9364-7bef4c80274e', name: 'Bird Survey Site 6', latitude: -29.9847, longitude: 148.0873 },
].map((site) => ({ ...site, description: 'Placeholder site with sample coordinates near Walgett' }))

export const SEED_SPECIES = [
  { id: 'b1c8e9a3-e6f1-4e1d-b3fc-62be3a7c7fa1', group: 'bird', commonName: 'Galah', scientificName: 'Eolophus roseicapilla' },
  { id: 'f4d6202a-39c3-4736-bdb5-36fccb49e498', group: 'bird', commonName: 'Sulphur-crested Cockatoo', scientificName: 'Cacatua galerita' },
  { id: 'e1c90a7c-f0b5-4e6d-a520-6cc2c9bcf039', group: 'bird', commonName: 'Australian Magpie', scientificName: 'Gymnorhina tibicen' },
  { id: 'f3a6548f-a438-4ea0-9935-da19c700c7ce', group: 'bird', commonName: 'Laughing Kookaburra', scientificName: 'Dacelo novaeguineae' },
  { id: '39ea0edf-419a-4516-86ac-ddfca334ba61', group: 'bird', commonName: 'Willie Wagtail', scientificName: 'Rhipidura leucophrys' },
  { id: '108479b7-8703-4e04-a757-376ae3e85aa7', group: 'bird', commonName: 'Masked Lapwing', scientificName: 'Vanellus miles' },
  { id: 'c8a036b3-3847-4cf9-9320-163fb7ed9549', group: 'bird', commonName: 'Emu', scientificName: 'Dromaius novaehollandiae' },
  { id: '61e1ba46-7e8d-4a4f-875f-ca3c23470299', group: 'bird', commonName: 'Brolga', scientificName: 'Antigone rubicunda' },
  { id: '5c1d62fb-c154-4597-bc07-6005ba1785aa', group: 'bird', commonName: 'Australian Pelican', scientificName: 'Pelecanus conspicillatus' },
  { id: '1b86d6dd-8f05-43e5-9d66-838cdfe5ed8d', group: 'bird', commonName: 'Pacific Black Duck', scientificName: 'Anas superciliosa' },
  { id: 'c97ab223-6533-4e8f-9716-42aebb67e655', group: 'bird', commonName: 'White-faced Heron', scientificName: 'Egretta novaehollandiae' },
  { id: '47927066-f738-4277-b63f-51185f00d1a3', group: 'bird', commonName: 'Little Pied Cormorant', scientificName: 'Microcarbo melanoleucos' },
  { id: '74bcb345-76bd-4d91-ad75-77bae961de65', group: 'turtle', commonName: 'Eastern Long-necked Turtle', scientificName: 'Chelodina longicollis' },
  { id: '038d54b5-cdc5-4b93-9a81-5113ccd4d088', group: 'turtle', commonName: 'Murray River Turtle', scientificName: 'Emydura macquarii' },
  { id: '01815ba1-513b-4222-be99-ce5fd31d852a', group: 'turtle', commonName: 'Broad-shelled Turtle', scientificName: 'Chelodina expansa' },
] as const

// Placeholder options until the client confirms them
const GENDER_OPTIONS: FieldOption[] = [
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'unknown', label: 'Unknown' },
]

const AGE_OPTIONS: FieldOption[] = [
  { value: 'hatchling', label: 'Hatchling' },
  { value: 'juvenile', label: 'Juvenile' },
  { value: 'adult', label: 'Adult' },
  { value: 'unknown', label: 'Unknown' },
]

// From the Rangers' brief
const TURTLE_STATUS_OPTIONS: FieldOption[] = [
  { value: 'live', label: 'Live turtle' },
  { value: 'live_moved', label: 'Live turtle: moved away from danger' },
  { value: 'dead', label: 'Dead turtle' },
]

const CAUSE_OF_DEATH: FieldDefinition = {
  key: 'causeOfDeath',
  label: 'Cause of death (write "unknown" if not known)',
  type: 'text',
  requiredWhen: { field: 'status', equals: 'dead' },
}

export const SEED_CATEGORIES = [
  {
    id: 'a830c254-1e4c-46a8-90dd-bbac90d06915',
    name: 'Bird Survey',
    description: 'Record bird sightings at a survey site',
    version: {
      id: 'fd8911bd-4b91-4443-bcf3-d64570b14707',
      version: 1,
      fields: [
        {
          key: 'birds',
          label: 'Birds',
          type: 'group',
          repeatable: true,
          required: true,
          fields: [
            { key: 'species', label: 'Species', type: 'species', speciesGroup: 'bird', required: true },
            { key: 'count', label: 'Number observed', type: 'number', min: 1, required: true },
            { key: 'waterbird', label: 'Waterbird?', type: 'boolean', required: true },
          ],
        },
      ],
    },
  },
  {
    id: '888790c1-b813-4119-b4e3-441e973565f1',
    name: 'Turtle Survey',
    description: 'Record measurements and details of a turtle',
    version: {
      id: 'd8b8060e-6c28-408d-a208-361f0ba30202',
      version: 1,
      fields: [
        { key: 'species', label: 'Turtle species', type: 'species', speciesGroup: 'turtle', required: true },
        { key: 'heightCm', label: 'Height', type: 'number', unit: 'cm', min: 0 },
        { key: 'widthCm', label: 'Width', type: 'number', unit: 'cm', min: 0 },
        { key: 'weightG', label: 'Weight', type: 'number', unit: 'g', min: 0 },
        { key: 'gender', label: 'Gender', type: 'select', options: GENDER_OPTIONS },
        { key: 'age', label: 'Age', type: 'select', options: AGE_OPTIONS },
        { key: 'status', label: 'Status', type: 'select', options: TURTLE_STATUS_OPTIONS, required: true },
        CAUSE_OF_DEATH,
        { key: 'capturedBefore', label: 'Has the turtle been captured before?', type: 'boolean' },
        { key: 'hasCaptureMarking', label: 'Is there a marking from being captured before?', type: 'boolean' },
      ],
    },
  },
  {
    id: 'da908e1a-7f01-4752-8c4a-6710e5122d4d',
    name: 'Turtle Nest Protection',
    description: 'Check on a protected turtle nest',
    version: {
      id: '53de6336-5c17-459e-a177-91f6fdb67315',
      version: 1,
      fields: [
        { key: 'species', label: 'Turtle species', type: 'species', speciesGroup: 'turtle' },
        {
          key: 'protectionStatus',
          label: 'Nest protection status',
          type: 'select',
          required: true,
          options: [
            { value: 'intact', label: 'Intact' },
            { value: 'damaged', label: 'Damaged' },
            { value: 'missing', label: 'Missing' },
          ],
        },
        {
          key: 'nestStatus',
          label: 'Nest status',
          type: 'select',
          required: true,
          options: [
            { value: 'intact', label: 'Intact' },
            { value: 'partially_excavated', label: 'Partially excavated' },
            { value: 'fully_destroyed', label: 'Fully destroyed' },
          ],
        },
        { key: 'daysSinceProtected', label: 'Days since protecting the nest', type: 'number', min: 0 },
      ],
    },
  },
  {
    id: 'b97b693b-4cf8-4204-a72e-add859736e7d',
    name: 'Turtle Sighting',
    description: 'Record a turtle seen in the wild',
    version: {
      id: '6acfe98b-ed0d-41e1-879e-c6cbec4f9b34',
      version: 1,
      fields: [
        { key: 'nestsWithin10m', label: 'Number of nests seen within 10 m of your location', type: 'number', min: 0 },
        { key: 'species', label: 'Turtle species', type: 'species', speciesGroup: 'turtle', required: true },
        { key: 'age', label: 'Age', type: 'select', options: AGE_OPTIONS },
        { key: 'status', label: 'Status', type: 'select', options: TURTLE_STATUS_OPTIONS, required: true },
        CAUSE_OF_DEATH,
        { key: 'gender', label: 'Gender', type: 'select', options: GENDER_OPTIONS },
        { key: 'wasNesting', label: 'Was the turtle nesting?', type: 'boolean' },
      ],
    },
  },
] satisfies {
  id: string
  name: string
  description: string
  version: { id: string; version: number; fields: FieldDefinition[] }
}[]

const [birdSurvey, turtleSurvey, nestProtection, turtleSighting] = SEED_CATEGORIES
const speciesId = (commonName: string) => {
  const found = SEED_SPECIES.find((s) => s.commonName === commonName)
  if (!found) throw new Error(`Unknown seed species: ${commonName}`)
  return found.id
}

// One complete sample observation per built-in category, so lists have something to show
export const SEED_OBSERVATIONS = [
  {
    id: 'f0dd71fe-bbb5-4775-94ba-ba75b1e17707',
    category: birdSurvey,
    observedAt: '2026-10-01T07:30:00+10:00',
    siteId: SEED_SITES[0].id,
    locationName: null,
    latitude: SEED_SITES[0].latitude,
    longitude: SEED_SITES[0].longitude,
    data: {
      birds: [
        { species: speciesId('Galah'), count: 14, waterbird: false },
        { species: speciesId('Australian Pelican'), count: 3, waterbird: true },
        { species: speciesId('Pacific Black Duck'), count: 6, waterbird: true },
      ],
    },
  },
  {
    id: '59d8177a-07e8-4411-9323-ff256628cce8',
    category: turtleSurvey,
    observedAt: '2026-10-03T09:15:00+10:00',
    siteId: null,
    locationName: 'Sample river bend',
    latitude: -30.0402,
    longitude: 148.1188,
    data: {
      species: speciesId('Eastern Long-necked Turtle'),
      heightCm: 7.5,
      widthCm: 16,
      weightG: 820,
      gender: 'female',
      age: 'adult',
      status: 'live',
      capturedBefore: false,
      hasCaptureMarking: false,
    },
  },
  {
    id: '45b054d3-0d48-457f-983d-9d7eff241140',
    category: nestProtection,
    observedAt: '2026-10-06T08:00:00+11:00',
    siteId: null,
    locationName: 'Sample nesting bank',
    latitude: -30.0365,
    longitude: 148.1331,
    data: {
      species: speciesId('Murray River Turtle'),
      protectionStatus: 'intact',
      nestStatus: 'partially_excavated',
      daysSinceProtected: 12,
    },
  },
  {
    id: '9b3829a7-477c-48c0-8671-a870abe95652',
    category: turtleSighting,
    observedAt: '2026-10-08T16:45:00+11:00',
    siteId: SEED_SITES[1].id,
    locationName: null,
    latitude: SEED_SITES[1].latitude,
    longitude: SEED_SITES[1].longitude,
    data: {
      nestsWithin10m: 2,
      species: speciesId('Murray River Turtle'),
      age: 'adult',
      status: 'live_moved',
      gender: 'unknown',
      wasNesting: false,
    },
  },
].map((observation) => ({
  ...observation,
  notes: 'Sample data for testing. Not a real observation.',
}))
