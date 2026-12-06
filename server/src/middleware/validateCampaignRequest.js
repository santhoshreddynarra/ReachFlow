const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const { CAMPAIGN_STATUSES, normalizeCampaignInput } = require('../utils/campaignInput')

function sendValidationError(response, fields) {
  return response.status(400).json({
    error: 'Please check the provided campaign fields.',
    fields,
  })
}

function getRequestBody(request) {
  if (
    typeof request.body !== 'object' ||
    request.body === null ||
    Array.isArray(request.body)
  ) {
    return {}
  }

  return request.body
}

function validateCampaignInput(request, response, next) {
  const { fields, input } = normalizeCampaignInput(
    getRequestBody(request),
    request.method === 'POST',
  )

  if (Object.keys(fields).length > 0) {
    return sendValidationError(response, fields)
  }

  request.validatedCampaignInput = input
  return next()
}

function validateCampaignId(request, response, next) {
  if (!UUID_PATTERN.test(request.params.id)) {
    return response.status(400).json({ error: 'Campaign ID must be a valid UUID.' })
  }

  return next()
}

function validateRecipientId(request, response, next) {
  if (!UUID_PATTERN.test(request.params.recipientId)) {
    return response.status(400).json({ error: 'Recipient ID must be a valid UUID.' })
  }

  return next()
}

function parsePageAndLimit(query, fields) {
  const page = query.page === undefined ? 1 : Number(query.page)
  const limit = query.limit === undefined ? 25 : Number(query.limit)

  if (!Number.isSafeInteger(page) || page < 1) {
    fields.page = 'Page must be a positive whole number.'
  }
  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    fields.limit = 'Limit must be a whole number between 1 and 100.'
  }
  if (
    Number.isSafeInteger(page) &&
    Number.isSafeInteger(limit) &&
    (page - 1) * limit > 2147483647
  ) {
    fields.page = 'Page is too large.'
  }

  return { page, limit }
}

function validateCampaignPagination(request, response, next) {
  const fields = {}
  const { page, limit } = parsePageAndLimit(request.query, fields)
  const search = request.query.search === undefined ? '' : request.query.search
  const status = request.query.status === undefined ? '' : request.query.status

  if (typeof search !== 'string' || search.length > 200) {
    fields.search = 'Search must be 200 characters or fewer.'
  }
  if (
    typeof status !== 'string' ||
    (status !== '' && !CAMPAIGN_STATUSES.includes(status))
  ) {
    fields.status = 'Choose a valid campaign status filter.'
  }

  if (Object.keys(fields).length > 0) {
    return sendValidationError(response, fields)
  }

  request.campaignPagination = {
    page,
    limit,
    search: search.trim(),
    status: status || null,
  }
  return next()
}

function validateRecipientPagination(request, response, next) {
  const fields = {}
  const { page, limit } = parsePageAndLimit(request.query, fields)
  const search = request.query.search === undefined ? '' : request.query.search

  if (typeof search !== 'string' || search.length > 200) {
    fields.search = 'Search must be 200 characters or fewer.'
  }

  if (Object.keys(fields).length > 0) {
    return sendValidationError(response, fields)
  }

  request.recipientPagination = { page, limit, search: search.trim() }
  return next()
}

function validateRecipientLeadIds(request, response, next) {
  const { leadIds } = getRequestBody(request)
  const fields = {}

  if (!Array.isArray(leadIds) || leadIds.length < 1 || leadIds.length > 100) {
    fields.leadIds = 'Select between 1 and 100 leads.'
  } else if (leadIds.some((id) => typeof id !== 'string' || !UUID_PATTERN.test(id))) {
    fields.leadIds = 'Every lead ID must be a valid UUID.'
  }

  if (Object.keys(fields).length > 0) {
    return sendValidationError(response, fields)
  }

  const uniqueLeadIds = [...new Set(leadIds)]
  request.validatedRecipientLeadIds = uniqueLeadIds
  request.duplicateRecipientInputCount = leadIds.length - uniqueLeadIds.length
  return next()
}

module.exports = {
  validateCampaignId,
  validateCampaignInput,
  validateCampaignPagination,
  validateRecipientId,
  validateRecipientLeadIds,
  validateRecipientPagination,
}
