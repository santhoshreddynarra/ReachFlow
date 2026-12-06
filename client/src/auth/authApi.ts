export type AuthUser = {
  id: string
  name: string
  email: string
  createdAt: string
}

type ApiErrorPayload = {
  error?: unknown
  fields?: unknown
}

export class AuthApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string>

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'AuthApiError'
    this.status = status
    this.fields = fields
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isAuthUser(value: unknown): value is AuthUser {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    typeof value.createdAt === 'string'
  )
}

function getFieldErrors(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {}
  }

  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  )
}

async function readResponse(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text.length === 0) {
    return undefined
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new AuthApiError('The server returned an invalid response.', response.status)
  }
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.headers ?? {}),
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  const payload = await readResponse(response)

  if (!response.ok) {
    const body = isRecord(payload) ? (payload as ApiErrorPayload) : {}
    const message =
      typeof body.error === 'string' ? body.error : 'The request could not be completed.'
    throw new AuthApiError(message, response.status, getFieldErrors(body.fields))
  }

  return payload
}

function userFromResponse(payload: unknown): AuthUser {
  if (!isRecord(payload) || !isAuthUser(payload.user)) {
    throw new AuthApiError('The server returned an invalid user profile.', 502)
  }

  return payload.user
}

export async function fetchCurrentUser(): Promise<AuthUser> {
  return userFromResponse(await request('/api/auth/me'))
}

export async function loginRequest(email: string, password: string): Promise<AuthUser> {
  const payload = await request('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
  return userFromResponse(payload)
}

export async function registerRequest(
  name: string,
  email: string,
  password: string,
): Promise<AuthUser> {
  const payload = await request('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ name, email, password }),
  })
  return userFromResponse(payload)
}

export async function logoutRequest(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' })
}
