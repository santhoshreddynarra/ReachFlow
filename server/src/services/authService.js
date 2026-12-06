const crypto = require('node:crypto')
const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const { pool } = require('../config/database')
const { JWT_SECRET, SESSION_TTL_SECONDS } = require('../config/auth')

const BCRYPT_ROUNDS = 12
const DUMMY_HASH = bcrypt.hash(
  crypto.randomBytes(32).toString('hex'),
  BCRYPT_ROUNDS,
)

class AuthError extends Error {
  constructor(message, statusCode) {
    super(message)
    this.statusCode = statusCode
  }
}

async function registerUser({ name, email, password }) {
  const existingUser = await pool.query(
    'SELECT 1 FROM users WHERE lower(email) = $1',
    [email],
  )

  if (existingUser.rowCount > 0) {
    throw new AuthError('An account with this email already exists.', 409)
  }

  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS)

  try {
    const result = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ($1, $2, $3)
       RETURNING id, name, email, created_at AS "createdAt"`,
      [name, email, passwordHash],
    )

    return result.rows[0]
  } catch (error) {
    if (error.code === '23505') {
      throw new AuthError('An account with this email already exists.', 409)
    }

    throw error
  }
}

async function loginUser({ email, password }) {
  const result = await pool.query(
    `SELECT id, name, email, password_hash, created_at AS "createdAt"
     FROM users
     WHERE lower(email) = $1`,
    [email],
  )
  const user = result.rows[0]
  const passwordHash = user ? user.password_hash : await DUMMY_HASH
  const passwordMatches = await bcrypt.compare(password, passwordHash)

  if (!user || !passwordMatches) {
    throw new AuthError('Invalid email or password.', 401)
  }

  const tokenId = crypto.randomUUID()
  const expiresAt = new Date(
    (Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS) * 1000,
  )
  const token = jwt.sign(
    { jti: tokenId },
    JWT_SECRET,
    {
      algorithm: 'HS256',
      subject: user.id,
      expiresIn: SESSION_TTL_SECONDS,
    },
  )

  await pool.query(
    `INSERT INTO auth_sessions (user_id, token_id, expires_at)
     VALUES ($1, $2, $3)`,
    [user.id, tokenId, expiresAt],
  )

  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      createdAt: user.createdAt,
    },
  }
}

function isExpectedJwtError(error) {
  return (
    error.name === 'JsonWebTokenError' ||
    error.name === 'TokenExpiredError' ||
    error.name === 'NotBeforeError'
  )
}

async function revokeToken(token) {
  if (!token) {
    return
  }

  let claims
  try {
    claims = jwt.verify(token, JWT_SECRET, { algorithms: ['HS256'] })
  } catch (error) {
    if (isExpectedJwtError(error)) {
      return
    }

    throw error
  }

  if (
    typeof claims !== 'object' ||
    typeof claims.sub !== 'string' ||
    typeof claims.jti !== 'string'
  ) {
    return
  }

  await pool.query(
    `UPDATE auth_sessions
     SET revoked_at = CURRENT_TIMESTAMP
     WHERE token_id = $1
       AND user_id = $2
       AND revoked_at IS NULL`,
    [claims.jti, claims.sub],
  )
}

module.exports = { AuthError, loginUser, registerUser, revokeToken }
