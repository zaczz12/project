export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    ...options,
    credentials: 'include',
    headers: {
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...options.headers
    }
  })

  if (response.status === 204) {
    return undefined as T
  }

  const data = await response.json()

  if (!response.ok) {
    throw new ApiError(
      data.message || 'Request failed',
      response.status
    )
  }

  return data as T
}

export function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'An error occurred.'
}

export function loginCheck(error: unknown): boolean {
  return error instanceof ApiError && error.status === 401
}