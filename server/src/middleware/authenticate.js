const jwt = require('jsonwebtoken')
const { pool } = require('../config/database')
const { AUTH_COOKIE_NAME, JWT_SECRET } = require('../config/auth')

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i

function getCookieValue(cookieHeader, name) {
  if (!cookieHeader) {
    return null
  }

  for (const cookie of cookieHeader.split(';')) {
    const separatorIndex = cookie.indexOf('=')
    if (separatorIndex < 0 || cookie.slice(0, separatorIndex).trim() !== name) {
      continue
    }

    return cookie.slice(separatorIndex + 1).trim()
  }

  return null
}

function sendUnauthorized(response) {
  return response.status(401).json({ error: 'Authentication required.' })
}

async function authenticate(request, response, next) {
  const token = getCookieValue(request.headers.cookie, AUTH_COOKIE_NAME)

  if (!token) {
    return sendUnauthorized(response)
  }

  let claims
  try {
    claims = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] })
  } catch {
    return sendUnauthorized(response)
  }

  if (
    typeof claims !== 'object' ||
    typeof claims.sub !== 'string' ||
    !UUID_PATTERN.test(claims.sub) ||
    typeof claims.jti !== 'string' ||
    !UUID_PATTERN.test(claims.jti)
  ) {
    return sendUnauthorized(response)
  }

  try {
    const result = await pool.query(
      `SELECT users.id, users.name, users.email, users.created_at AS "createdAt"
       FROM auth_sessions
       INNER JOIN users ON users.id = auth_sessions.user_id
       WHERE auth_sessions.token_id = $1
         AND auth_sessions.user_id = $2
         AND auth_sessions.revoked_at IS NULL
         AND auth_sessions.expires_at > CURRENT_TIMESTAMP`,
      [claims.jti, claims.sub],
    )

    if (result.rowCount !== 1) {
      return sendUnauthorized(response)
    }

    request.authenticatedUser = result.rows[0]
    return next()
  } catch (error) {
    return next(error)
  }
}

module.exports = { authenticate, getCookieValue }
