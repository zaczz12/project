// Request bodies for the user management routes.
import { z } from 'zod'

const role = z.enum(['ranger', 'supervisor', 'administrator'])

const displayName = z.string().trim().min(1, 'Enter a name.').max(100)

const email = z
  .email()
  .trim()
  .toLowerCase()
  .max(254)
  .nullish()
  .or(z.literal('').transform(() => null))

// Same rules as the signup form
const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,30}$/, 'Use 3–30 letters, numbers or underscores.')

// temporary: the user must choose their own password when they next log in
const passwordFields = {
  password: z.string().max(1024),
  temporary: z.boolean().default(true),
}

export const createUserBody = z.object({
  username,
  displayName,
  email,
  role: role.default('ranger'),
  ...passwordFields,
})

export const updateUserBody = z
  .object({ displayName, email, role, isActive: z.boolean() })
  .partial()
  .refine((body) => Object.keys(body).length > 0, 'Nothing to change.')

export const setPasswordBody = z.object(passwordFields)

export const userIdParam = z.object({ id: z.uuid() })

export type CreateUserInput = z.infer<typeof createUserBody>
export type UpdateUserInput = z.infer<typeof updateUserBody>
export type SetPasswordInput = z.infer<typeof setPasswordBody>
