const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const { normalizeLeadInput } = require('../utils/leadInput')

function sendValidationError(response, fields) {
  return response.status(400).json({
    error: 'Please check the provided lead fields.',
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

function validateLeadInput(request, response, next) {
  const { fields, input } = normalizeLeadInput(getRequestBody(request))

  if (Object.keys(fields).length > 0) {
    return sendValidationError(response, fields)
  }

  request.validatedLeadInput = input
  return next()
}

function validateLeadId(request, response, next) {
  if (!UUID_PATTERN.test(request.params.id)) {
    return response.status(400).json({ error: 'Lead ID must be a valid UUID.' })
  }

  return next()
}

function validateLeadPagination(request, response, next) {
  const page = request.query.page === undefined ? 1 : Number(request.query.page)
  const limit = request.query.limit === undefined ? 25 : Number(request.query.limit)
  const search = request.query.search === undefined ? '' : request.query.search
  const fields = {}

  if (!Number.isSafeInteger(page) || page < 1) {
    fields.page = 'Page must be a positive whole number.'
  }

  if (!Number.isSafeInteger(limit) || limit < 1 || limit > 100) {
    fields.limit = 'Limit must be a whole number between 1 and 100.'
  }

  if (typeof search !== 'string' || search.length > 200) {
    fields.search = 'Search must be 200 characters or fewer.'
  }

  if (
    Number.isSafeInteger(page) &&
    Number.isSafeInteger(limit) &&
    (page - 1) * limit > 2147483647
  ) {
    fields.page = 'Page is too large.'
  }

  if (Object.keys(fields).length > 0) {
    return sendValidationError(response, fields)
  }

  request.leadPagination = { page, limit, search: search.trim() }
  return next()
}

module.exports = {
  validateLeadId,
  validateLeadInput,
  validateLeadPagination,
}
