// In memory ReferenceRepository for tests. Names are unique ignoring case, like the database.
import { randomUUID } from 'node:crypto'
import type {
  CategoryOption,
  CreateSpeciesInput,
  ManagedSite,
  ManagedSpecies,
  ReferenceRepository,
  SpeciesOption,
  StaffOption,
} from './repository.js'
import type { CreateSiteInput, UpdateSiteInput, UpdateSpeciesInput } from './validation.js'

// Same shape as the error postgres.js throws for a unique index
function uniqueViolation() {
  return Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' })
}

const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase()

export class MemoryReferenceRepository implements ReferenceRepository {
  categories: CategoryOption[] = []
  staff: StaffOption[] = []
  species = new Map<string, ManagedSpecies>()
  sites = new Map<string, ManagedSite>()
  // Display names for createdByName
  names = new Map<string, string>()

  addSpecies(fields: Partial<ManagedSpecies> & Pick<ManagedSpecies, 'commonName'>): ManagedSpecies {
    const now = new Date()
    const row: ManagedSpecies = {
      id: randomUUID(),
      group: 'bird',
      scientificName: null,
      gamilaraayYuwaalaraayName: null,
      needsReview: false,
      isActive: true,
      createdBy: null,
      createdByName: null,
      createdAt: now,
      updatedAt: now,
      ...fields,
    }
    this.species.set(row.id, row)
    return structuredClone(row)
  }

  addSite(fields: Partial<ManagedSite> & Pick<ManagedSite, 'name'>): ManagedSite {
    const now = new Date()
    const row: ManagedSite = {
      id: randomUUID(),
      description: null,
      latitude: null,
      longitude: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
      ...fields,
    }
    this.sites.set(row.id, row)
    return structuredClone(row)
  }

  async listCategories() {
    return structuredClone(this.categories)
  }

  async listStaff() {
    return structuredClone(this.staff)
  }

  async listSites() {
    return [...this.sites.values()]
      .filter((s) => s.isActive)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ id, name, description, latitude, longitude }) => ({ id, name, description, latitude, longitude }))
  }

  async listSpecies() {
    return [...this.species.values()]
      .filter((s) => s.isActive)
      .sort((a, b) => a.commonName.localeCompare(b.commonName))
      .map(toOption)
  }

  async findSpeciesByName(group: SpeciesOption['group'], commonName: string) {
    const row = [...this.species.values()].find((s) => s.group === group && same(s.commonName, commonName))
    return row && toOption(row)
  }

  async createSpecies(input: CreateSpeciesInput & { needsReview: boolean; createdBy: string }) {
    if (await this.findSpeciesByName(input.group, input.commonName)) throw uniqueViolation()
    return toOption(
      this.addSpecies({ ...input, commonName: input.commonName.trim(), createdByName: this.names.get(input.createdBy) ?? null }),
    )
  }

  async listAllSpecies() {
    return [...this.species.values()]
      .sort((a, b) => a.commonName.localeCompare(b.commonName))
      .map((s) => structuredClone(s))
  }

  async updateSpecies(id: string, changes: UpdateSpeciesInput) {
    const row = this.species.get(id)
    if (!row) return undefined
    const next = { ...row, ...changes }
    const clash = [...this.species.values()].some(
      (s) => s.id !== id && s.group === next.group && same(s.commonName, next.commonName),
    )
    if (clash) throw uniqueViolation()
    Object.assign(row, changes, { updatedAt: new Date() })
    return structuredClone(row)
  }

  async listAllSites() {
    return [...this.sites.values()].sort((a, b) => a.name.localeCompare(b.name)).map((s) => structuredClone(s))
  }

  async createSite(input: CreateSiteInput) {
    if ([...this.sites.values()].some((s) => same(s.name, input.name))) throw uniqueViolation()
    return this.addSite(input)
  }

  async updateSite(id: string, changes: UpdateSiteInput) {
    const row = this.sites.get(id)
    if (!row) return undefined
    if (changes.name && [...this.sites.values()].some((s) => s.id !== id && same(s.name, changes.name!))) {
      throw uniqueViolation()
    }
    Object.assign(row, changes, { updatedAt: new Date() })
    return structuredClone(row)
  }
}

function toOption({ id, group, commonName, scientificName, gamilaraayYuwaalaraayName, needsReview }: ManagedSpecies): SpeciesOption {
  return { id, group, commonName, scientificName, gamilaraayYuwaalaraayName, needsReview }
}
