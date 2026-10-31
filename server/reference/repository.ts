// Read only lists used to fill in the observation form: activity categories,
// monitoring sites and staff. Archived and deactivated records are left out.
import { asc, eq, inArray } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { categories, categoryVersions, sites, species, users } from '../db/schema.js'

// A category with its latest field definitions. New observations are saved with this version.
export type CategoryOption = {
  id: string
  name: string
  description: string | null
  isBuiltIn: boolean
  categoryVersionId: string
  version: number
  fields: unknown
}

// Fields required for a site entry
export type SiteOption = {
  id: string
  name: string
  description: string | null
  latitude: number | null
  longitude: number | null
}


// Fields required for a species entry
export type SpeciesOption = {
  id: string
  group: 'bird' | 'turtle' | 'other'
  commonName: string
  scientificName: string | null
}

export type CreateSpeciesInput = {
  commonName: string
  group: 'bird' | 'turtle' | 'other'
}

// Only what is needed to pick staff present. Never includes password or login fields.
export type StaffOption = {
  id: string
  displayName: string
  role: 'ranger' | 'supervisor' | 'administrator'
}

export interface ReferenceRepository {
  listCategories(): Promise<CategoryOption[]>
  listSites(): Promise<SiteOption[]>
  listStaff(): Promise<StaffOption[]>
  listSpecies(): Promise<SpeciesOption[]>
  createSpecies(input: CreateSpeciesInput): Promise<SpeciesOption>
}

export class DrizzleReferenceRepository implements ReferenceRepository {
  async listCategories() {
    const db = getDb()
    const rows = await db
      .select()
      .from(categories)
      .where(eq(categories.isArchived, false))
      .orderBy(asc(categories.name))
    if (rows.length === 0) return []

    const versions = await db
      .select()
      .from(categoryVersions)
      .where(
        inArray(
          categoryVersions.categoryId,
          rows.map((r) => r.id),
        ),
      )

    const options: CategoryOption[] = []
    for (const category of rows) {
      const latest = versions
        .filter((v) => v.categoryId === category.id)
        .reduce<(typeof versions)[number] | undefined>((a, b) => (a && a.version > b.version ? a : b), undefined)
      // A category without any versions has no form yet, so it cannot be used
      if (!latest) continue
      options.push({
        id: category.id,
        name: category.name,
        description: category.description,
        isBuiltIn: category.isBuiltIn,
        categoryVersionId: latest.id,
        version: latest.version,
        fields: latest.fields,
      })
    }
    return options
  }

  async listSites() {
    return getDb()
      .select({
        id: sites.id,
        name: sites.name,
        description: sites.description,
        latitude: sites.latitude,
        longitude: sites.longitude,
      })
      .from(sites)
      .where(eq(sites.isActive, true))
      .orderBy(asc(sites.name))
  }

async listSpecies() {
    return getDb()
      .select({
        id: species.id,
        group: species.group,
        commonName: species.commonName,
        scientificName: species.scientificName,
      })
      .from(species)
      .where(eq(species.isActive, true))
      .orderBy(asc(species.commonName))
  }

async createSpecies(input: CreateSpeciesInput) {
  const commonName = input.commonName.trim()
  const [created] = await getDb()
    .insert(species)
    .values({
      group: input.group,
      commonName,
    })
    .returning({
      id: species.id,
      group: species.group,
      commonName: species.commonName,
      scientificName: species.scientificName,
    })

  return created
}

async listStaff() {
    return getDb()
      .select({ id: users.id, displayName: users.displayName, role: users.role })
      .from(users)
      .where(eq(users.isActive, true))
      .orderBy(asc(users.displayName))
  }
}
