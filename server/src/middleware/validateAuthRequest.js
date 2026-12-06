const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const MIN_PASSWORD_BYTES = 8
const MAX_PASSWORD_BYTES = 72

function passwordByteLength(password) {
  return Buffer.byteLength(password, 'utf8')
}

function isValidPassword(password) {
  if (typeof password !== 'string') {
    return false
  }

  const length = passwordByteLength(password)
  return length >= MIN_PASSWORD_BYTES && length <= MAX_PASSWORD_BYTES
}

function sendValidationError(response, fields) {
  return response.status(400).json({
    error: 'Please check the provided fields.',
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

function validateRegistration(request, response, next) {
  const { name, email, password } = getRequestBody(request)
  const fields = {}
  const normalizedName = typeof name === 'string' ? name.trim() : ''
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

  if (normalizedName.length < 1 || normalizedName.length > 120) {
    fields.name = 'Name is required and must be 120 characters or fewer.'
  }

  if (
    normalizedEmail.length > 254 ||
    !EMAIL_PATTERN.test(normalizedEmail)
  ) {
    fields.email = 'Enter a valid email address.'
  }

  if (!isValidPassword(password)) {
    fields.password = 'Password must be between 8 and 72 bytes.'
  }

  if (Object.keys(fields).length > 0) {
    return sendValidationError(response, fields)
  }

  request.validatedAuthInput = {
    name: normalizedName,
    email: normalizedEmail,
    password,
  }

  return next()
}

function validateLogin(request, response, next) {
  const { email, password } = getRequestBody(request)
  const fields = {}
  const normalizedEmail = typeof email === 'string' ? email.trim().toLowerCase() : ''

  if (
    normalizedEmail.length > 254 ||
    !EMAIL_PATTERN.test(normalizedEmail)
  ) {
    fields.email = 'Enter a valid email address.'
  }

  if (typeof password !== 'string' || password.length === 0) {
    fields.password = 'Password is required.'
  } else if (passwordByteLength(password) > MAX_PASSWORD_BYTES) {
    fields.password = 'Password must be 72 bytes or fewer.'
  }

  if (Object.keys(fields).length > 0) {
    return sendValidationError(response, fields)
  }

  request.validatedAuthInput = {
    email: normalizedEmail,
    password,
  }

  return next()
}

module.exports = { validateLogin, validateRegistration }
