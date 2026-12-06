export type Lead = {
  id: string
  firstName: string | null
  lastName: string | null
  email: string
  company: string | null
  jobTitle: string | null
  website: string | null
  industry: string | null
  location: string | null
  notes: string | null
  status: 'new' | 'contacted' | 'replied' | 'qualified' | 'unqualified'
  createdAt: string
  updatedAt: string
}

export type LeadInput = {
  firstName: string
  lastName: string
  email: string
  company: string
  jobTitle: string
  website: string
  industry: string
  location: string
  notes: string
}

export type LeadList = {
  leads: Lead[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export type LeadImportRow = {
  row: number
  status: 'imported' | 'skipped' | 'failed'
  email?: string
  message?: string
  errors?: Record<string, string>
}

export type LeadImportResult = {
  summary: {
    totalRows: number
    imported: number
    skipped: number
    failed: number
  }
  rows: LeadImportRow[]
}

export class LeadApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string>

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'LeadApiError'
    this.status = status
    this.fields = fields
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === 'string'
}

function isLeadStatus(value: unknown): value is Lead['status'] {
  return (
    value === 'new' ||
    value === 'contacted' ||
    value === 'replied' ||
    value === 'qualified' ||
    value === 'unqualified'
  )
}

function isLead(value: unknown): value is Lead {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    isNullableString(value.firstName) &&
    isNullableString(value.lastName) &&
    typeof value.email === 'string' &&
    isNullableString(value.company) &&
    isNullableString(value.jobTitle) &&
    isNullableString(value.website) &&
    isNullableString(value.industry) &&
    isNullableString(value.location) &&
    isNullableString(value.notes) &&
    isLeadStatus(value.status) &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  )
}

function fieldErrors(value: unknown): Record<string, string> {
  if (!isRecord(value)) {
    return {}
  }

  return Object.fromEntries(
    Object.entries(value).filter(
      (entry): entry is [string, string] => typeof entry[1] === 'string',
    ),
  )
}

function isImportRow(value: unknown): value is LeadImportRow {
  if (
    !isRecord(value) ||
    typeof value.row !== 'number' ||
    (value.status !== 'imported' &&
      value.status !== 'skipped' &&
      value.status !== 'failed')
  ) {
    return false
  }

  return (
    (value.email === undefined || typeof value.email === 'string') &&
    (value.message === undefined || typeof value.message === 'string') &&
    (value.errors === undefined ||
      (isRecord(value.errors) &&
        Object.values(value.errors).every((message) => typeof message === 'string')))
  )
}

function isImportSummary(
  value: unknown,
): value is LeadImportResult['summary'] {
  return (
    isRecord(value) &&
    typeof value.totalRows === 'number' &&
    typeof value.imported === 'number' &&
    typeof value.skipped === 'number' &&
    typeof value.failed === 'number'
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
    throw new LeadApiError('The server returned an invalid response.', response.status)
  }
}

async function request(path: string, init?: RequestInit): Promise<unknown> {
  const isFormData = init?.body instanceof FormData
  const response = await fetch(path, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.headers ?? {}),
      ...(init?.body && !isFormData ? { 'Content-Type': 'application/json' } : {}),
    },
  })
  const payload = await readResponse(response)

  if (!response.ok) {
    const body = isRecord(payload) ? payload : {}
    throw new LeadApiError(
      typeof body.error === 'string'
        ? body.error
        : 'The request could not be completed.',
      response.status,
      fieldErrors(body.fields),
    )
  }

  return payload
}

function listFromResponse(payload: unknown): LeadList {
  if (
    !isRecord(payload) ||
    !Array.isArray(payload.leads) ||
    !payload.leads.every(isLead) ||
    !isRecord(payload.pagination) ||
    typeof payload.pagination.page !== 'number' ||
    typeof payload.pagination.limit !== 'number' ||
    typeof payload.pagination.total !== 'number' ||
    typeof payload.pagination.totalPages !== 'number'
  ) {
    throw new LeadApiError('The server returned an invalid leads response.', 502)
  }

  return {
    leads: payload.leads,
    pagination: {
      page: payload.pagination.page,
      limit: payload.pagination.limit,
      total: payload.pagination.total,
      totalPages: payload.pagination.totalPages,
    },
  }
}

function leadFromResponse(payload: unknown): Lead {
  if (!isRecord(payload) || !isLead(payload.lead)) {
    throw new LeadApiError('The server returned an invalid lead response.', 502)
  }
  return payload.lead
}

export async function fetchLeads(
  page: number,
  search: string,
  signal?: AbortSignal,
): Promise<LeadList> {
  const query = new URLSearchParams({ page: String(page), limit: '25', search })
  return listFromResponse(
    await request(`/api/leads?${query}`, { method: 'GET', signal }),
  )
}

export async function createLead(input: LeadInput): Promise<Lead> {
  return leadFromResponse(
    await request('/api/leads', { method: 'POST', body: JSON.stringify(input) }),
  )
}

export async function updateLead(id: string, input: LeadInput): Promise<Lead> {
  return leadFromResponse(
    await request(`/api/leads/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteLead(id: string): Promise<void> {
  await request(`/api/leads/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function importLeads(file: File): Promise<LeadImportResult> {
  const body = new FormData()
  body.append('file', file)
  const payload = await request('/api/leads/import', { method: 'POST', body })

  if (
    !isRecord(payload) ||
    !isImportSummary(payload.summary) ||
    !Array.isArray(payload.rows) ||
    !payload.rows.every(isImportRow)
  ) {
    throw new LeadApiError('The server returned an invalid CSV import summary.', 502)
  }

  return {
    summary: {
      totalRows: payload.summary.totalRows,
      imported: payload.summary.imported,
      skipped: payload.summary.skipped,
      failed: payload.summary.failed,
    },
    rows: payload.rows,
  }
}
