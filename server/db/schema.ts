// Database schema. Column names are written in camelCase here and stored as
// snake_case in Postgres (see `casing` in client.ts and drizzle.config.ts).
//
// After changing this file, run `npm run db:generate` to create a migration.
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

const timestamps = {
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp({ withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
}

export const userRole = pgEnum('user_role', ['ranger', 'supervisor', 'administrator'])
export const speciesGroup = pgEnum('species_group', ['bird', 'turtle', 'other'])
export const observationStatus = pgEnum('observation_status', ['draft', 'complete'])
export const locationSource = pgEnum('location_source', ['gps', 'manual'])
export const historyAction = pgEnum('history_action', ['created', 'updated', 'deleted', 'conflict_copy'])
export const reviewReason = pgEnum('review_reason', ['sync_conflict', 'possible_duplicate'])

// Staff accounts. Accounts are deactivated rather than deleted so their records remain.
export const users = pgTable(
  'users',
  {
    id: uuid().primaryKey().defaultRandom(),
    username: text().notNull(),
    email: text(),
    displayName: text().notNull(),
    role: userRole().notNull().default('ranger'),
    passwordHash: text().notNull(),
    mustChangePassword: boolean().notNull().default(true),
    isActive: boolean().notNull().default(true),
    failedLoginAttempts: integer().notNull().default(0),
    lockedUntil: timestamp({ withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('users_username_unique').on(sql`lower(${t.username})`),
    uniqueIndex('users_email_unique').on(sql`lower(${t.email})`),
    check('users_failed_login_attempts_check', sql`${t.failedLoginAttempts} >= 0`),
  ],
)

// Login sessions. Stores a SHA-256 hash of the token, never the token itself.
export const sessions = pgTable(
  'sessions',
  {
    id: uuid().primaryKey().defaultRandom(),
    userId: uuid()
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    tokenHash: text().notNull(),
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('sessions_token_hash_unique').on(t.tokenHash),
    index('sessions_user_id_idx').on(t.userId),
  ],
)

// Named monitoring sites. Archived (isActive = false) rather than deleted.
export const sites = pgTable(
  'sites',
  {
    id: uuid().primaryKey().defaultRandom(),
    name: text().notNull(),
    description: text(),
    latitude: doublePrecision(),
    longitude: doublePrecision(),
    isActive: boolean().notNull().default(true),
    ...timestamps,
  },
  (t) => [
    uniqueIndex('sites_name_unique').on(sql`lower(${t.name})`),
    check('sites_latitude_check', sql`${t.latitude} between -90 and 90`),
    check('sites_longitude_check', sql`${t.longitude} between -180 and 180`),
  ],
)

// Species list used by species fields. Archived (isActive = false) rather than deleted.
// Administrators manage the list (W18DAPPLE-22). Species other staff add from the observation
// form or offline sync can be used straight away, but are marked needsReview for an administrator.
export const species = pgTable(
  'species',
  {
    id: uuid().primaryKey().defaultRandom(),
    group: speciesGroup().notNull(),
    commonName: text().notNull(),
    scientificName: text(),
    gamilaraayYuwaalaraayName: text(),
    isActive: boolean().notNull().default(true),
    needsReview: boolean().notNull().default(false),
    // Who added it. Empty for species from the seed data.
    createdBy: uuid().references(() => users.id),
    ...timestamps,
  },
  (t) => [uniqueIndex('species_group_common_name_unique').on(t.group, sql`lower(${t.commonName})`)],
)

// Activity categories (e.g. Bird Survey). IDs can be generated on the device
// because categories can be created offline.
export const categories = pgTable(
  'categories',
  {
    id: uuid().primaryKey(),
    name: text().notNull(),
    description: text(),
    isBuiltIn: boolean().notNull().default(false),
    isArchived: boolean().notNull().default(false),
    createdBy: uuid()
      .notNull()
      .references(() => users.id),
    ...timestamps,
  },
  (t) => [uniqueIndex('categories_name_unique').on(sql`lower(${t.name})`)],
)

// Field definitions for a category. Rows are never edited: changing a category
// adds a new version, so existing observations keep the fields they were made with.
export const categoryVersions = pgTable(
  'category_versions',
  {
    id: uuid().primaryKey(),
    categoryId: uuid()
      .notNull()
      .references(() => categories.id),
    version: integer().notNull(),
    fields: jsonb().notNull(),
    createdBy: uuid()
      .notNull()
      .references(() => users.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex('category_versions_category_version_unique').on(t.categoryId, t.version),
    check('category_versions_version_check', sql`${t.version} >= 1`),
  ],
)

// Field observations. The ID is generated on the device so the same record keeps
// the same ID offline and on the server, and re-uploading it cannot create a duplicate.
// Sync status (Pending, Synced, Failed) is only tracked on the device.
export const observations = pgTable(
  'observations',
  {
    id: uuid().primaryKey(),
    // Optional so a draft can be saved before an activity is chosen
    categoryId: uuid().references(() => categories.id),
    categoryVersionId: uuid().references(() => categoryVersions.id),
    status: observationStatus().notNull().default('draft'),
    observedAt: timestamp({ withTimezone: true }),

    // Location: a named site and/or a typed location name, plus optional coordinates
    siteId: uuid().references(() => sites.id),
    locationName: text(),
    latitude: doublePrecision(),
    longitude: doublePrecision(),
    locationSource: locationSource(),
    locationAccuracyM: doublePrecision(),
    locationNotes: text(),

    notes: text(),
    // Category specific values, shaped by the category version's field definitions
    data: jsonb().$type<Record<string, unknown>>().notNull().default({}),

    // Increases on every edit, used to detect sync conflicts
    version: integer().notNull().default(1),
    createdBy: uuid()
      .notNull()
      .references(() => users.id),
    updatedBy: uuid()
      .notNull()
      .references(() => users.id),
    // Set on the device when the record was created and last edited
    createdAt: timestamp({ withTimezone: true }).notNull(),
    updatedAt: timestamp({ withTimezone: true }).notNull(),
    // Set by the server on every write, so devices can fetch what changed since their last sync
    serverUpdatedAt: timestamp({ withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    // Soft delete, so deletions reach other devices and history is kept
    deletedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index('observations_category_id_idx').on(t.categoryId),
    index('observations_site_id_idx').on(t.siteId),
    index('observations_created_by_idx').on(t.createdBy),
    index('observations_observed_at_idx').on(t.observedAt),
    index('observations_server_updated_at_idx').on(t.serverUpdatedAt),
    check(
      'observations_complete_check',
      sql`${t.status} = 'draft' or (${t.categoryId} is not null and ${t.categoryVersionId} is not null and ${t.observedAt} is not null and (${t.siteId} is not null or ${t.locationName} is not null))`,
    ),
    check('observations_latitude_check', sql`${t.latitude} between -90 and 90`),
    check('observations_longitude_check', sql`${t.longitude} between -180 and 180`),
    check('observations_version_check', sql`${t.version} >= 1`),
  ],
)

// Staff present for an observation (one or more per observation).
export const observationStaff = pgTable(
  'observation_staff',
  {
    observationId: uuid()
      .notNull()
      .references(() => observations.id, { onDelete: 'cascade' }),
    userId: uuid()
      .notNull()
      .references(() => users.id),
  },
  (t) => [
    primaryKey({ columns: [t.observationId, t.userId] }),
    index('observation_staff_user_id_idx').on(t.userId),
  ],
)

// Photo records. The image itself is kept in Supabase Storage at storagePath.
// IDs are generated on the device because photos can be taken offline.
export const photos = pgTable(
  'photos',
  {
    id: uuid().primaryKey(),
    observationId: uuid()
      .notNull()
      .references(() => observations.id, { onDelete: 'cascade' }),
    // Which field the photo belongs to, if any (e.g. a specific bird record)
    fieldKey: text(),
    storagePath: text().notNull(),
    contentType: text().notNull(),
    sizeBytes: integer().notNull(),
    createdBy: uuid()
      .notNull()
      .references(() => users.id),
    createdAt: timestamp({ withTimezone: true }).notNull(),
    deletedAt: timestamp({ withTimezone: true }),
  },
  (t) => [
    index('photos_observation_id_idx').on(t.observationId),
    check('photos_size_bytes_check', sql`${t.sizeBytes} >= 0`),
  ],
)

// Edit history for observations (W18DAPPLE-24). Every write adds a row with a copy of the
// observation as it was saved, so earlier versions can always be looked at again.
// Rows are never changed or removed: a trigger in the migration blocks UPDATE and DELETE.
export const observationHistory = pgTable(
  'observation_history',
  {
    id: uuid().primaryKey().defaultRandom(),
    // No cascade: observations are soft deleted, and history must outlive them
    observationId: uuid()
      .notNull()
      .references(() => observations.id),
    // The version this copy was saved as. For a conflict_copy, the version the device's edit was based on.
    version: integer().notNull(),
    // conflict_copy is a device's edit that lost a sync conflict and was not applied
    action: historyAction().notNull(),
    snapshot: jsonb().$type<Record<string, unknown>>().notNull(),
    changedBy: uuid()
      .notNull()
      .references(() => users.id),
    // The device's time of the change
    changedAt: timestamp({ withTimezone: true }).notNull(),
    // When the server received it
    recordedAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index('observation_history_observation_id_idx').on(t.observationId, t.version),
    check('observation_history_version_check', sql`${t.version} >= 1`),
  ],
)

// Observations a supervisor should look at: sync conflicts, and possible duplicates
// (same category, location, day and observer). Nothing is deleted automatically.
export const reviewFlags = pgTable(
  'review_flags',
  {
    id: uuid().primaryKey().defaultRandom(),
    observationId: uuid()
      .notNull()
      .references(() => observations.id),
    reason: reviewReason().notNull(),
    // sync_conflict: the version that was not kept
    historyId: uuid().references(() => observationHistory.id),
    // possible_duplicate: the observation this one looks like
    duplicateOfId: uuid().references(() => observations.id),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    resolvedAt: timestamp({ withTimezone: true }),
    resolvedBy: uuid().references(() => users.id),
  },
  (t) => [
    index('review_flags_observation_id_idx').on(t.observationId),
    index('review_flags_resolved_at_idx').on(t.resolvedAt),
  ],
)
