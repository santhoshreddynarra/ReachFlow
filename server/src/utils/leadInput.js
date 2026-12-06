const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const FIELD_LIMITS = {
  firstName: 100,
  lastName: 100,
  company: 200,
  jobTitle: 200,
  website: 500,
  industry: 120,
  location: 120,
  notes: 5000,
}

function normalizeOptionalString(value, field, fields) {
  if (value === undefined || value === null || value === '') {
    return null
  }

  if (typeof value !== 'string') {
    fields[field] = 'Enter text for this field.'
    return null
  }

  const normalized = value.trim()
  if (normalized.length > FIELD_LIMITS[field]) {
    fields[field] = `Must be ${FIELD_LIMITS[field]} characters or fewer.`
    return null
  }

  return normalized || null
}

function normalizeLeadInput(body) {
  const fields = {}
  const firstName =
    typeof body.firstName === 'string' ? body.firstName.trim() : ''
  const lastName =
    typeof body.lastName === 'string' ? body.lastName.trim() : ''
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : ''

  if (firstName.length < 1 || firstName.length > FIELD_LIMITS.firstName) {
    fields.firstName = 'First name is required and must be 100 characters or fewer.'
  }

  if (lastName.length < 1 || lastName.length > FIELD_LIMITS.lastName) {
    fields.lastName = 'Last name is required and must be 100 characters or fewer.'
  }

  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    fields.email = 'Enter a valid email address.'
  }

  const optionalFields = {}
  for (const field of Object.keys(FIELD_LIMITS).filter(
    (field) => field !== 'firstName' && field !== 'lastName',
  )) {
    optionalFields[field] = normalizeOptionalString(body[field], field, fields)
  }

  return {
    fields,
    input: { firstName, lastName, email, ...optionalFields },
  }
}

module.exports = { normalizeLeadInput }
