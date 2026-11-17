import { badRequest, conflict, forbidden, notFound } from '../errors.js'
import type { PublicUser } from '../services/auth.service.js'
import {
  OBSERVATION_TIME_ZONE,
  toSnapshot,
  type Observation,
  type ObservationRepository,
  type ObservationStatus,
} from './repository.js'
import {
  hasNewImageData,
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

// Changing any of these can make an observation match another one
const DUPLICATE_FIELDS = ['status', 'categoryId', 'observedAt', 'siteId', 'locationName'] as const

// Returned with the observation when an edit from a device clashed with a change made
// elsewhere. The later edit is kept; the other one stays in the history and is flagged.
export type SyncConflict = {
  // Whose edit is now the current version
  kept: 'yours' | 'theirs'
  reviewFlagId: string
  message: string
}

export type UpdateResult = Observation & { conflict?: SyncConflict }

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
    await this.flagDuplicates(observation)
    return { observation, created: true }
  }

  // Edits an observation. Used both to correct a saved observation and to finish a draft.
  //
  // When the device sends baseVersion and the observation has changed since that version
  // (e.g. edited offline on one iPad and online on another), the edit with the later
  // updatedAt becomes current. The other one is kept in the history and flagged for a
  // supervisor, and the response says what happened in `conflict`.
  async update(user: CurrentUser, id: string, { baseVersion, ...input }: UpdateObservationInput): Promise<UpdateResult> {
    const existing = await this.findAllowed(user, id)
    if (input.data !== undefined && hasNewImageData(input.data, existing.data)) {
      throw badRequest('invalid_request', 'Attach photographs separately from observation data.')
    }

    if (baseVersion !== undefined && baseVersion > existing.version) {
      throw badRequest('invalid_request', 'The version sent is newer than the saved observation.')
    }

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

    const changes = { ...input, staffIds, updatedBy: user.id, updatedAt: input.updatedAt ?? new Date() }
    const isConflict = baseVersion !== undefined && baseVersion < existing.version

    // Their edit is later, so it stays current and this one only goes into the history
    if (isConflict && changes.updatedAt <= existing.updatedAt) {
      const copy = await this.repo.addHistory({
        observationId: id,
        version: baseVersion,
        action: 'conflict_copy',
        snapshot: toSnapshot({ ...merged, ...changes, staffIds: merged.staffIds }),
        changedBy: user.id,
        changedAt: changes.updatedAt,
      })
      const flag = await this.repo.addReviewFlag({ observationId: id, reason: 'sync_conflict', historyId: copy.id })
      return { ...existing, conflict: await this.conflict(existing, 'theirs', flag.id) }
    }

    // Saved only if nobody else saved in the meantime, so two uploads cannot overwrite each other
    const updated = await this.repo.update(id, changes, existing.version)
    if (!updated) {
      throw conflict('version_changed', 'This observation was changed while your changes were being saved. Please try again.')
    }
    if (DUPLICATE_FIELDS.some((field) => field in input)) {
      await this.flagDuplicates(updated)
    }
    if (!isConflict) return updated

    // This edit is later. The version it replaced is already in the history.
    const replaced = (await this.repo.listHistory(id)).find(
      (h) => h.version === existing.version && h.action !== 'conflict_copy',
    )
    const flag = await this.repo.addReviewFlag({
      observationId: id,
      reason: 'sync_conflict',
      historyId:
        replaced?.id ??
        // Observations saved before history was recorded have no entry yet
        (
          await this.repo.addHistory({
            observationId: id,
            version: existing.version,
            action: 'conflict_copy',
            snapshot: toSnapshot(existing),
            changedBy: existing.updatedBy,
            changedAt: existing.updatedAt,
          })
        ).id,
    })
    return { ...updated, conflict: await this.conflict(updated, 'yours', flag.id) }
  }

  // Every saved version of the observation, oldest first, including deleted observations
  // and edits that lost a sync conflict. The route only lets supervisors and administrators in.
  async history(id: string) {
    const observation = await this.repo.findById(id)
    if (!observation) {
      throw notFound('This observation could not be found.')
    }
    return this.repo.listHistory(id)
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

  // Observations that look like the same record entered twice are flagged for a
  // supervisor to decide. Nothing is merged or deleted automatically.
  private async flagDuplicates(observation: Observation) {
    for (const otherId of await this.repo.findPossibleDuplicates(observation)) {
      // A pair a supervisor has already looked at is not flagged again on every edit
      if (await this.repo.duplicateFlagExists(observation.id, otherId)) continue
      await this.repo.addReviewFlag({ observationId: observation.id, reason: 'possible_duplicate', duplicateOfId: otherId })
    }
  }

  private async conflict(observation: Observation, kept: SyncConflict['kept'], reviewFlagId: string): Promise<SyncConflict> {
    const label = await this.describe(observation)
    const message =
      kept === 'yours'
        ? `${label} was also changed by someone else. Your changes were kept because they were made later. The other version is saved in its history for a supervisor to review.`
        : `${label} was changed by someone else after you edited it, so their changes were kept. Your version is saved in its history for a supervisor to review.`
    return { kept, reviewFlagId, message }
  }

  // e.g. "The Bird Survey at Bird Survey Site 1 on 9 Oct 2026"
  private async describe(observation: Observation) {
    const names = await this.repo.findNames(observation)
    const place = names.site ?? observation.locationName
    const day = observation.observedAt?.toLocaleDateString('en-AU', {
      timeZone: OBSERVATION_TIME_ZONE,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })
    return [
      names.category ? `The ${names.category} observation` : 'An observation',
      place && `at ${place}`,
      day && `on ${day}`,
    ]
      .filter(Boolean)
      .join(' ')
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
