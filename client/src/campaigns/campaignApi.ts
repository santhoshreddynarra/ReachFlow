export type CampaignStatus =
  | 'draft'
  | 'scheduled'
  | 'active'
  | 'paused'
  | 'completed'
  | 'archived'

export type Campaign = {
  id: string
  name: string
  description: string | null
  subject: string | null
  body: string | null
  status: CampaignStatus
  recipientCount: number
  createdAt: string
  updatedAt: string
}

export type CampaignInput = {
  name: string
  description: string
  subject: string
  body: string
  status: CampaignStatus
}

export type CampaignList = {
  campaigns: Campaign[]
  pagination: {
    page: number
    limit: number
    total: number
    totalPages: number
  }
}

export type CampaignRecipient = {
  recipientId: string
  leadId: string
  firstName: string | null
  lastName: string | null
  name: string
  email: string
  company: string | null
  jobTitle: string | null
  status: string
  addedAt: string
}

export type CampaignRecipientList = {
  recipients: CampaignRecipient[]
  pagination: CampaignList['pagination']
}

export type AddRecipientsResult = {
  added: number
  skipped: number
  recipientCount: number
}

type Pagination = CampaignList['pagination']

const CAMPAIGN_STATUSES: CampaignStatus[] = [
  'draft',
  'scheduled',
  'active',
  'paused',
  'completed',
  'archived',
]

export class CampaignApiError extends Error {
  readonly status: number
  readonly fields: Record<string, string>

  constructor(message: string, status: number, fields: Record<string, string> = {}) {
    super(message)
    this.name = 'CampaignApiError'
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

function isCampaignStatus(value: unknown): value is CampaignStatus {
  return typeof value === 'string' && CAMPAIGN_STATUSES.includes(value as CampaignStatus)
}

function isPagination(value: unknown): value is Pagination {
  return (
    isRecord(value) &&
    typeof value.page === 'number' &&
    typeof value.limit === 'number' &&
    typeof value.total === 'number' &&
    typeof value.totalPages === 'number'
  )
}

function isCampaign(value: unknown): value is Campaign {
  return (
    isRecord(value) &&
    typeof value.id === 'string' &&
    typeof value.name === 'string' &&
    isNullableString(value.description) &&
    isNullableString(value.subject) &&
    isNullableString(value.body) &&
    isCampaignStatus(value.status) &&
    typeof value.recipientCount === 'number' &&
    typeof value.createdAt === 'string' &&
    typeof value.updatedAt === 'string'
  )
}

function isCampaignRecipient(value: unknown): value is CampaignRecipient {
  return (
    isRecord(value) &&
    typeof value.recipientId === 'string' &&
    typeof value.leadId === 'string' &&
    isNullableString(value.firstName) &&
    isNullableString(value.lastName) &&
    typeof value.name === 'string' &&
    typeof value.email === 'string' &&
    isNullableString(value.company) &&
    isNullableString(value.jobTitle) &&
    typeof value.status === 'string' &&
    typeof value.addedAt === 'string'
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

async function readResponse(response: Response): Promise<unknown> {
  const text = await response.text()
  if (text.length === 0) {
    return undefined
  }

  try {
    return JSON.parse(text) as unknown
  } catch {
    throw new CampaignApiError('The server returned an invalid response.', response.status)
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
    const body = isRecord(payload) ? payload : {}
    throw new CampaignApiError(
      typeof body.error === 'string'
        ? body.error
        : 'The request could not be completed.',
      response.status,
      fieldErrors(body.fields),
    )
  }

  return payload
}

function campaignFromResponse(payload: unknown): Campaign {
  if (!isRecord(payload) || !isCampaign(payload.campaign)) {
    throw new CampaignApiError('The server returned an invalid campaign response.', 502)
  }
  return payload.campaign
}

export async function fetchCampaigns(
  page: number,
  search: string,
  status: string,
  signal?: AbortSignal,
): Promise<CampaignList> {
  const query = new URLSearchParams({
    page: String(page),
    limit: '25',
    search,
    status,
  })
  const payload = await request(`/api/campaigns?${query}`, { method: 'GET', signal })

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.campaigns) ||
    !payload.campaigns.every(isCampaign) ||
    !isPagination(payload.pagination)
  ) {
    throw new CampaignApiError('The server returned an invalid campaigns response.', 502)
  }

  return { campaigns: payload.campaigns, pagination: payload.pagination }
}

export async function fetchCampaign(id: string): Promise<Campaign> {
  return campaignFromResponse(
    await request(`/api/campaigns/${encodeURIComponent(id)}`, { method: 'GET' }),
  )
}

export async function createCampaign(input: CampaignInput): Promise<Campaign> {
  return campaignFromResponse(
    await request('/api/campaigns', { method: 'POST', body: JSON.stringify(input) }),
  )
}

export async function updateCampaign(
  id: string,
  input: CampaignInput,
): Promise<Campaign> {
  return campaignFromResponse(
    await request(`/api/campaigns/${encodeURIComponent(id)}`, {
      method: 'PUT',
      body: JSON.stringify(input),
    }),
  )
}

export async function deleteCampaign(id: string): Promise<void> {
  await request(`/api/campaigns/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function fetchCampaignRecipients(
  campaignId: string,
  page: number,
  search: string,
  signal?: AbortSignal,
): Promise<CampaignRecipientList> {
  const query = new URLSearchParams({ page: String(page), limit: '25', search })
  const payload = await request(
    `/api/campaigns/${encodeURIComponent(campaignId)}/recipients?${query}`,
    { method: 'GET', signal },
  )

  if (
    !isRecord(payload) ||
    !Array.isArray(payload.recipients) ||
    !payload.recipients.every(isCampaignRecipient) ||
    !isPagination(payload.pagination)
  ) {
    throw new CampaignApiError('The server returned an invalid recipients response.', 502)
  }

  return { recipients: payload.recipients, pagination: payload.pagination }
}

export async function addCampaignRecipients(
  campaignId: string,
  leadIds: string[],
): Promise<AddRecipientsResult> {
  const payload = await request(
    `/api/campaigns/${encodeURIComponent(campaignId)}/recipients`,
    { method: 'POST', body: JSON.stringify({ leadIds }) },
  )

  if (
    !isRecord(payload) ||
    typeof payload.added !== 'number' ||
    typeof payload.skipped !== 'number' ||
    typeof payload.recipientCount !== 'number'
  ) {
    throw new CampaignApiError('The server returned an invalid recipient result.', 502)
  }

  return {
    added: payload.added,
    skipped: payload.skipped,
    recipientCount: payload.recipientCount,
  }
}

export async function removeCampaignRecipient(
  campaignId: string,
  recipientId: string,
): Promise<void> {
  await request(
    `/api/campaigns/${encodeURIComponent(campaignId)}/recipients/${encodeURIComponent(recipientId)}`,
    { method: 'DELETE' },
  )
}
