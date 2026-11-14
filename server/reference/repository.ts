// Lists used to fill in the observation form: activity categories, monitoring sites,
// species and staff. Archived and deactivated records are left out of the form lists.
// Administrators also manage species and sites here (W18DAPPLE-22).
import { and, asc, eq, inArray, sql } from 'drizzle-orm'
import { getDb } from '../db/client.js'
import { categories, categoryVersions, sites, species, users } from '../db/schema.js'
import type { CreateSiteInput, CreateSpeciesInput, UpdateSiteInput, UpdateSpeciesInput } from './validation.js'

export type { CreateSpeciesInput } from './validation.js'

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
  gamilaraayYuwaalaraayName: string | null
  // Added by someone other than an administrator and not checked yet
  needsReview: boolean
}

// A species as administrators see it, including archived ones
export type ManagedSpecies = SpeciesOption & {
  isActive: boolean
  createdBy: string | null
  createdByName: string | null
  createdAt: Date
  updatedAt: Date
}

// A site as administrators see it, including archived ones
export type ManagedSite = SiteOption & {
  isActive: boolean
  createdAt: Date
  updatedAt: Date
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

  // Species with the same group and common name (ignoring case), archived or not
  findSpeciesByName(group: SpeciesOption['group'], commonName: string): Promise<SpeciesOption | undefined>
  createSpecies(input: CreateSpeciesInput & { needsReview: boolean; createdBy: string }): Promise<SpeciesOption>
  // Every species, including archived ones, for administrators
  listAllSpecies(): Promise<ManagedSpecies[]>
  // Undefined if the species does not exist
  updateSpecies(id: string, changes: UpdateSpeciesInput): Promise<ManagedSpecies | undefined>

  // Every site, including archived ones, for administrators
  listAllSites(): Promise<ManagedSite[]>
  createSite(input: CreateSiteInput): Promise<ManagedSite>
  // Undefined if the site does not exist
  updateSite(id: string, changes: UpdateSiteInput): Promise<ManagedSite | undefined>
}

const speciesOption = {
  id: species.id,
  group: species.group,
  commonName: species.commonName,
  scientificName: species.scientificName,
  gamilaraayYuwaalaraayName: species.gamilaraayYuwaalaraayName,
  needsReview: species.needsReview,
}

const managedSite = {
  id: sites.id,
  name: sites.name,
  description: sites.description,
  latitude: sites.latitude,
  longitude: sites.longitude,
  isActive: sites.isActive,
  createdAt: sites.createdAt,
  updatedAt: sites.updatedAt,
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
      .select(speciesOption)
      .from(species)
      .where(eq(species.isActive, true))
      .orderBy(asc(species.commonName))
  }

  async findSpeciesByName(group: SpeciesOption['group'], commonName: string) {
    const [row] = await getDb()
      .select(speciesOption)
      .from(species)
      .where(and(eq(species.group, group), sql`lower(${species.commonName}) = lower(${commonName.trim()})`))
      .limit(1)
    return row
  }

  async createSpecies(input: CreateSpeciesInput & { needsReview: boolean; createdBy: string }) {
    const [created] = await getDb()
      .insert(species)
      .values({ ...input, commonName: input.commonName.trim() })
      .returning(speciesOption)
    return created
  }

  async listAllSpecies() {
    return this.managedSpecies().orderBy(asc(sql`lower(${species.commonName})`))
  }

  async updateSpecies(id: string, changes: UpdateSpeciesInput) {
    const [row] = await getDb().update(species).set(changes).where(eq(species.id, id)).returning({ id: species.id })
    if (!row) return undefined
    const [updated] = await this.managedSpecies().where(eq(species.id, id))
    return updated
  }

  private managedSpecies() {
    return getDb()
      .select({
        ...speciesOption,
        isActive: species.isActive,
        createdBy: species.createdBy,
        createdByName: users.displayName,
        createdAt: species.createdAt,
        updatedAt: species.updatedAt,
      })
      .from(species)
      .leftJoin(users, eq(users.id, species.createdBy))
      .$dynamic()
  }

  async listAllSites() {
    return getDb()
      .select(managedSite)
      .from(sites)
      .orderBy(asc(sql`lower(${sites.name})`))
  }

  async createSite(input: CreateSiteInput) {
    const [created] = await getDb().insert(sites).values(input).returning(managedSite)
    return created
  }

  async updateSite(id: string, changes: UpdateSiteInput) {
    const [row] = await getDb().update(sites).set(changes).where(eq(sites.id, id)).returning(managedSite)
    return row
  }

  async listStaff() {
    return getDb()
      .select({ id: users.id, displayName: users.displayName, role: users.role })
      .from(users)
      .where(eq(users.isActive, true))
      .orderBy(asc(users.displayName))
  }
}
