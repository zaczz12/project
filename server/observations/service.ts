import { badRequest, conflict, forbidden, notFound } from '../errors.js'
import type { PublicUser } from '../services/auth.service.js'
import type { Observation, ObservationRepository, ObservationStatus } from './repository.js'
import {
  missingRequiredFields,
  type CreateObservationInput,
  type UpdateObservationInput,
} from './validation.js'

type ReferenceFields = {
  categoryId?: string | null
  categoryVersionId?: string | null
  siteId?: string | null
  staffIds?: string[]
}

// The logged in user. A user without a role is treated as a ranger.
export type CurrentUser = Pick<PublicUser, 'id'> & Partial<Pick<PublicUser, 'role'>>

// Supervisors and administrators can view, edit and delete everyone's observations (W18DAPPLE-3)
function canManageAll(user: CurrentUser) {
  return user.role === 'supervisor' || user.role === 'administrator'
}

export class ObservationService {
  private readonly repo: ObservationRepository

  constructor(repo: ObservationRepository) {
    this.repo = repo
  }

  // Rangers get their own observations, supervisors and administrators get everyone's. Includes drafts.
  list(user: CurrentUser, status?: ObservationStatus) {
    return canManageAll(user) ? this.repo.listAll(status) : this.repo.listByCreator(user.id, status)
  }

  get(user: CurrentUser, id: string) {
    return this.findAllowed(user, id)
  }

  // Saves a new observation. The device may send the same observation again if it
  // never got the response, so an ID the user already uploaded returns the existing record.
  async create(user: CurrentUser, input: CreateObservationInput): Promise<{ observation: Observation; created: boolean }> {
    const existing = await this.repo.findById(input.id)
    if (existing) {
      if (existing.createdBy !== user.id) {
        throw conflict('duplicate_id', 'Another observation already uses this ID.')
      }
      return { observation: existing, created: false }
    }

    const staffIds = [...new Set(input.staffIds)]
    if (input.status === 'complete') {
      this.checkComplete({ ...input, staffIds })
    }
    await this.checkReferences({ ...input, staffIds })

    const observation = await this.repo.insert({
      ...input,
      staffIds,
      createdBy: user.id,
      updatedBy: user.id,
    })
    return { observation, created: true }
  }

  // Edits an observation. Used both to correct a saved observation and to finish a draft.
  async update(user: CurrentUser, id: string, input: UpdateObservationInput) {
    const existing = await this.findAllowed(user, id)

    if (existing.status === 'complete' && input.status === 'draft') {
      throw badRequest('complete_to_draft', 'A complete observation cannot be changed back to a draft.')
    }

    const staffIds = input.staffIds && [...new Set(input.staffIds)]
    const merged = { ...existing, ...input, staffIds: staffIds ?? existing.staffIds }
    if (merged.status === 'complete') {
      this.checkComplete(merged)
    }

    // Only check what changed, so an observation at a site that has since been
    // archived can still be edited
    const categoryChanged = input.categoryId !== undefined || input.categoryVersionId !== undefined
    await this.checkReferences({
      ...(categoryChanged && { categoryId: merged.categoryId, categoryVersionId: merged.categoryVersionId }),
      siteId: input.siteId,
      staffIds,
    })

    return this.repo.update(id, {
      ...input,
      staffIds,
      updatedBy: user.id,
      updatedAt: input.updatedAt ?? new Date(),
    })
  }

  // The app asks the user to confirm before calling this
  async delete(user: CurrentUser, id: string) {
    await this.findAllowed(user, id)
    await this.repo.softDelete(id, user.id, new Date())
  }

  // Rangers can only see and change observations they created
  private async findAllowed(user: CurrentUser, id: string) {
    const observation = await this.repo.findById(id)
    if (!observation || observation.deletedAt) {
      throw notFound('This observation could not be found.')
    }
    if (observation.createdBy !== user.id && !canManageAll(user)) {
      throw forbidden('You can only view or change observations you created.')
    }
    return observation
  }

  private checkComplete(fields: Parameters<typeof missingRequiredFields>[0]) {
    const missing = missingRequiredFields(fields)
    if (missing.length > 0) {
      throw badRequest('missing_required_fields', 'Fill in the required fields before saving.', { missing })
    }
  }

  // Makes sure the category, site and staff the observation refers to exist,
  // so a bad ID gets a clear error instead of a database error.
  private async checkReferences(fields: ReferenceFields) {
    const { categoryId, categoryVersionId, siteId, staffIds } = fields

    if (categoryVersionId && !categoryId) {
      throw badRequest('invalid_category', 'A category version was sent without its category.')
    }
    if (categoryId) {
      if (!categoryVersionId) {
        throw badRequest('invalid_category', 'A category was sent without its version.')
      }
      if (!(await this.repo.categoryVersionExists(categoryId, categoryVersionId))) {
        throw badRequest('unknown_category', 'That activity category no longer exists.')
      }
    }

    if (siteId && !(await this.repo.activeSiteExists(siteId))) {
      throw badRequest('unknown_site', 'That monitoring site no longer exists.')
    }

    if (staffIds && staffIds.length > 0) {
      const found = new Set(await this.repo.findActiveUserIds(staffIds))
      const unknown = staffIds.filter((id) => !found.has(id))
      if (unknown.length > 0) {
        throw badRequest('unknown_staff', 'Some of the selected staff no longer have accounts.', { staffIds: unknown })
      }
    }
  }
}
