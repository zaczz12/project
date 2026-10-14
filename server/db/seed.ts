// Loads the sample data in seed-data.ts into the database: `npm run db:seed`.
//
// Safe to run more than once, and never deletes anything:
// - sites, species and categories are inserted, or updated to match seed-data.ts
// - category versions and sample observations are only inserted if missing, so
//   versions in use and observations edited in the app are left alone
// No users are created. Seeded records belong to existing accounts (see seed-data.ts).
import { sql } from 'drizzle-orm'
import { getDb } from './client.js'
import { categories, categoryVersions, observations, observationStaff, sites, species, users } from './schema.js'
import {
  SEED_CATEGORIES,
  SEED_CATEGORY_OWNER,
  SEED_OBSERVATION_OWNER,
  SEED_OBSERVATIONS,
  SEED_SITES,
  SEED_SPECIES,
} from './seed-data.js'

async function findUserId(username: string): Promise<string> {
  const [user] = await getDb()
    .select({ id: users.id })
    .from(users)
    .where(sql`lower(${users.username}) = lower(${username})`)
  if (!user) {
    throw new Error(`User "${username}" not found. The seed attributes records to this existing account.`)
  }
  return user.id
}

async function seed() {
  const categoryOwnerId = await findUserId(SEED_CATEGORY_OWNER)
  const observationOwnerId = await findUserId(SEED_OBSERVATION_OWNER)
  const now = new Date()

  await getDb().transaction(async (tx) => {
    for (const site of SEED_SITES) {
      await tx
        .insert(sites)
        .values(site)
        .onConflictDoUpdate({
          target: sites.id,
          set: {
            name: site.name,
            description: site.description,
            latitude: site.latitude,
            longitude: site.longitude,
            updatedAt: now,
          },
        })
    }

    for (const item of SEED_SPECIES) {
      await tx
        .insert(species)
        .values(item)
        .onConflictDoUpdate({
          target: species.id,
          set: {
            group: item.group,
            commonName: item.commonName,
            scientificName: item.scientificName,
            updatedAt: now,
          },
        })
    }

    for (const category of SEED_CATEGORIES) {
      const values = { name: category.name, description: category.description, isBuiltIn: true }
      await tx
        .insert(categories)
        .values({ id: category.id, ...values, createdBy: categoryOwnerId })
        .onConflictDoUpdate({ target: categories.id, set: { ...values, updatedAt: now } })

      await tx
        .insert(categoryVersions)
        .values({
          id: category.version.id,
          categoryId: category.id,
          version: category.version.version,
          fields: category.version.fields,
          createdBy: categoryOwnerId,
        })
        .onConflictDoNothing()
    }

    for (const { category, observedAt, ...observation } of SEED_OBSERVATIONS) {
      await tx
        .insert(observations)
        .values({
          ...observation,
          categoryId: category.id,
          categoryVersionId: category.version.id,
          status: 'complete',
          observedAt: new Date(observedAt),
          locationSource: 'manual',
          createdBy: observationOwnerId,
          updatedBy: observationOwnerId,
          createdAt: now,
          updatedAt: now,
        })
        .onConflictDoNothing()

      await tx
        .insert(observationStaff)
        .values({ observationId: observation.id, userId: observationOwnerId })
        .onConflictDoNothing()
    }
  })

  console.log('Seed complete:')
  console.log(`  ${SEED_SITES.length} sites`)
  console.log(`  ${SEED_SPECIES.length} species`)
  console.log(`  ${SEED_CATEGORIES.length} categories (version 1 of each)`)
  console.log(`  ${SEED_OBSERVATIONS.length} sample observations by ${SEED_OBSERVATION_OWNER}`)
}

seed()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seed failed, nothing was changed:', err instanceof Error ? err.message : err)
    process.exit(1)
  })
