import { Hono } from 'hono'
import { and, desc, eq } from 'drizzle-orm'
import { z } from 'zod'
import { getDb } from '../db/client.js'
import { categories, categoryVersions } from '../db/schema.js'
import { badRequest, conflict, notFound } from '../errors.js'
import { requireRole, type AppEnv } from '../middleware/auth.js'

type Field = { key: string; label: string; type: string; fields?: Field[]; options?: { value: string; label: string }[]; required?: boolean }
const field: z.ZodType<Field> = z.lazy(() => z.object({
  key: z.string().min(1).max(200), label: z.string().trim().min(1).max(200),
  type: z.enum(['text', 'number', 'boolean', 'select', 'date', 'time', 'photo', 'species', 'group']),
  required: z.boolean().optional(), requiredWhen: z.object({ field: z.string(), equals: z.string() }).optional(),
  min: z.number().optional(), max: z.number().optional(), unit: z.string().optional(),
  speciesGroup: z.enum(['bird', 'turtle', 'other']).optional(), repeatable: z.boolean().optional(),
  options: z.array(z.object({ value: z.string().min(1), label: z.string().trim().min(1) })).optional(),
  fields: z.array(field).max(100).optional(),
}).superRefine((value, ctx) => {
  // Validation for unique keys
  if (value.type === 'select' && !value.options?.length) {
    ctx.addIssue({ code: 'custom', message: 'Dropdowns need options.' })
  }
  if (value.fields && new Set(value.fields.map((item) => item.key)).size !== value.fields.length) {
    ctx.addIssue({ code: 'custom', message: 'Field keys must be unique.' })
  }
}))

const bodySchema = z.object({
  id: z.uuid(), categoryVersionId: z.uuid(), name: z.string().trim().min(1).max(200),
  description: z.string().max(2000).nullable(), version: z.number().int().min(1),
  baseVersion: z.number().int().min(1).optional(), isArchived: z.boolean().default(false),
  fields: z.array(field).max(100).refine((items) => new Set(items.map((item) => item.key)).size === items.length),
})

export function categoryDefinitionRoutes() {
  const routes = new Hono<AppEnv>()
  // Get a category version by its ID or else throw an error
  routes.get('/:versionId', async (c) => {
    const parsed = z.uuid().safeParse(c.req.param('versionId'))
    if (!parsed.success) {
      throw badRequest('invalid_request', 'Invalid category version.')
    }

    const [row] = await getDb().select().from(categoryVersions).innerJoin(categories, eq(categories.id, categoryVersions.categoryId)).where(eq(categoryVersions.id, parsed.data))
    if (!row) {
      throw notFound('Category version not found.')
    }

    return c.json({ 
      ...row.categories, 
      categoryVersionId: row.category_versions.id, 
      version: row.category_versions.version, 
      fields: row.category_versions.fields 
    })
  })

  // Create or update a category version
  routes.post('/', requireRole('supervisor', 'administrator'), async (c) => {
    const parsed = bodySchema.safeParse(await c.req.json().catch(() => null))
    if (!parsed.success) {
      throw badRequest('invalid_request', 'Enter a category name, labelled fields and dropdown options.', parsed.error.issues)
    }
    const input = parsed.data
    try {
      return await getDb().transaction(async (tx) => {

        // Check if the category version ID already exists
        const [existingVersion] = await tx.select().from(categoryVersions).where(eq(categoryVersions.id, input.categoryVersionId))
        if (existingVersion) {
          if (existingVersion.categoryId !== input.id) {
            throw conflict('duplicate_id', 'This version ID is already in use.')
          }
          const [category] = await tx.select().from(categories).where(eq(categories.id, input.id))
          return c.json({ 
            ...category, 
            categoryVersionId: existingVersion.id, 
            version: existingVersion.version, 
            fields: existingVersion.fields 
          })
        }
        
        // Handle version for existing category or create a new one
        const [existing] = await tx.select().from(categories).where(eq(categories.id, input.id)).for('update')
        if (existing) {
          const [latest] = await tx.select().from(categoryVersions).where(eq(categoryVersions.categoryId, input.id)).orderBy(desc(categoryVersions.version)).limit(1)

          if (input.baseVersion !== latest.version || input.version !== latest.version + 1) {
            throw conflict('version_changed', 'This category changed elsewhere. Reload it before saving.')
          }

          await tx.update(categories).set({ 
            name: input.name, 
            description: input.description, 
            isArchived: input.isArchived }).where(eq(categories.id, input.id))
        } else {
          // If the category doesnt exist, make the version to be 1
          if (input.version !== 1) {
            throw badRequest('invalid_request', 'New categories must start at version 1.')
          }
          await tx.insert(categories).values({ 
            id: input.id, 
            name: input.name, 
            description: input.description, 
            isArchived: input.isArchived, 
            createdBy: c.get('auth').user.id 
          })
        }
        // Insert the new category verision into the table
        await tx.insert(categoryVersions).values({ 
          id: input.categoryVersionId, 
          categoryId: input.id, 
          version: input.version, 
          fields: input.fields, 
          createdBy: c.get('auth').user.id 
        })
          
        const [saved] = await tx.select().from(categories).where(and(eq(categories.id, input.id)))
        return c.json({ 
          ...saved, 
          categoryVersionId: input.categoryVersionId, 
          version: input.version, 
          fields: input.fields 
        }, 201)
      })
    } catch (error) {
      // Handle duplicate category names
      const cause = error as { code?: string; cause?: { code?: string } }
      if (cause.code === '23505' || cause.cause?.code === '23505') {
        throw conflict('duplicate_id', 'A category with this name already exists. Choose a unique name.')
      }
      throw error
    }
  })
  return routes
}
