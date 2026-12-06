const CAMPAIGN_STATUSES = [
  'draft',
  'scheduled',
  'active',
  'paused',
  'completed',
  'archived',
]
const CAMPAIGN_STATUS_SET = new Set(CAMPAIGN_STATUSES)

function normalizeOptionalText(value, field, maxLength, fields) {
  if (value === undefined || value === null || value === '') {
    return null
  }

  if (typeof value !== 'string') {
    fields[field] = 'Enter text for this field.'
    return null
  }

  const normalized = value.trim()
  if (normalized.length > maxLength) {
    fields[field] = `Must be ${maxLength} characters or fewer.`
    return null
  }

  return normalized || null
}

function normalizeCampaignInput(body, defaultStatus) {
  const fields = {}
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const subject = typeof body.subject === 'string' ? body.subject.trim() : ''
  const content = typeof body.body === 'string' ? body.body.trim() : ''
  const description = normalizeOptionalText(
    body.description,
    'description',
    2000,
    fields,
  )
  const status =
    body.status === undefined && defaultStatus
      ? 'draft'
      : typeof body.status === 'string'
        ? body.status.trim().toLowerCase()
        : ''

  if (name.length < 1 || name.length > 160) {
    fields.name = 'Campaign name is required and must be 160 characters or fewer.'
  }

  if (subject.length < 1 || subject.length > 200) {
    fields.subject = 'Subject is required and must be 200 characters or fewer.'
  }

  if (content.length < 1 || content.length > 50000) {
    fields.body = 'Email body is required and must be 50,000 characters or fewer.'
  }

  if (!CAMPAIGN_STATUS_SET.has(status)) {
    fields.status = 'Choose a valid campaign status.'
  }

  return {
    fields,
    input: { name, description, subject, body: content, status },
  }
}

module.exports = { CAMPAIGN_STATUSES, normalizeCampaignInput }
