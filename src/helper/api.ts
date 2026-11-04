export class ApiError extends Error {
  status: number
  code?: string
  constructor(message: string, status: number, code?: string) {
    super(message)
    this.status = status
    this.code = code
  }
}

const REQUEST_TIMEOUT = 20_000

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    signal: options.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT),
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  })

  if (response.status === 204) {
    return undefined as T
  }

  // A page that is not JSON (e.g. a wifi login page) is treated like no connection
  const data = await response.json().catch(() => null)
  if (data === null) {
    throw new ApiError('Request failed', response.ok ? 502 : response.status)
  }

  if (!response.ok) {
    throw new ApiError(
      data.message || 'Request failed',
      response.status,
      data.error
    )
  }

  return data as T
}

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'An error occurred.'
}

// True when the server could not do the work: no signal, or a 5xx error (e.g. the API is up
// but cannot reach the database). An answer such as 400 or 403 is a real error, not this.
export function isNetworkError(error: unknown): boolean {
  if (error instanceof ApiError) return error.status >= 500
  return true
}

export function loginCheck(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}