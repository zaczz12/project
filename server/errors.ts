import type { ErrorHandler } from 'hono'
import { HTTPException } from 'hono/http-exception'

// Fixed codes the frontend can check. Same format as the auth routes: { error: <code>, message }.
export type ErrorCode =
  | 'invalid_json'
  | 'invalid_request'
  | 'missing_required_fields'
  | 'complete_to_draft'
  | 'invalid_category'
  | 'unknown_category'
  | 'unknown_site'
  | 'unknown_staff'
  | 'not_permitted'
  | 'not_found'
  | 'duplicate_id'
  | 'username_taken'
  | 'weak_password'
  | 'cannot_change_own_account'
  | 'version_changed'
  | 'name_taken'
  | 'photo_storage_unavailable'

type ErrorStatus = 400 | 403 | 404 | 409 | 503

// Errors thrown by services. The error handler turns them into JSON responses.
// message is plain-English text that can be shown to the user as is.
export class ApiError extends Error {
  readonly status: ErrorStatus
  readonly code: ErrorCode
  readonly details?: unknown

  constructor(status: ErrorStatus, code: ErrorCode, message: string, details?: unknown) {
    super(message)
    this.status = status
    this.code = code
    this.details = details
  }
}

export const badRequest = (code: ErrorCode, message: string, details?: unknown) =>
  new ApiError(400, code, message, details)
export const forbidden = (message: string) => new ApiError(403, 'not_permitted', message)
export const notFound = (message: string) => new ApiError(404, 'not_found', message)
export const conflict = (code: ErrorCode, message: string) => new ApiError(409, code, message)
export const unavailable = (code: ErrorCode, message: string) => new ApiError(503, code, message)

// Unexpected errors are logged and a generic message is returned, so no database details leak.
export const handleError: ErrorHandler = (err, c) => {
  if (err instanceof ApiError) {
    return c.json({ error: err.code, message: err.message, details: err.details }, err.status)
  }
  if (err instanceof HTTPException) {
    return err.getResponse()
  }
  console.error('Unhandled API error:', err)
  return c.json({ error: 'internal_error', message: 'Something went wrong. Please try again.' }, 500)
}
