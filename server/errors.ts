import type { ErrorHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'

// Errors thrown by services. The error handler turns them into JSON responses.
export class ApiError extends Error {
  readonly status: 400 | 403 | 404 | 409
  readonly details?: unknown

  constructor(status: 400 | 403 | 404 | 409, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.details = details
  }
}

export const badRequest = (message: string, details?: unknown) => new ApiError(400, message, details)
export const forbidden = (message: string) => new ApiError(403, message)
export const notFound = (message: string) => new ApiError(404, message)
export const conflict = (message: string) => new ApiError(409, message)

// Unexpected errors are logged and a generic message is returned, so no database details leak.
export const handleError: ErrorHandler = (err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: err.message, details: err.details }, err.status)
  }
  if (err instanceof HTTPException) {
    return err.getResponse()
  }
  console.error('Unhandled API error:', err)
  return c.json({ error: 'Something went wrong' }, 500)
}
