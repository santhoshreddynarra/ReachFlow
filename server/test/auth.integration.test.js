const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const { test } = require('node:test')

const authTestDatabaseUrl = process.env.AUTH_TEST_DATABASE_URL
const authTestSecret = process.env.AUTH_TEST_JWT_SECRET

if (!authTestDatabaseUrl || !authTestSecret) {
  throw new Error(
    'Set AUTH_TEST_DATABASE_URL and AUTH_TEST_JWT_SECRET before running auth integration tests.',
  )
}

let testDatabaseName
try {
  testDatabaseName = decodeURIComponent(new URL(authTestDatabaseUrl).pathname.slice(1))
} catch {
  throw new Error('AUTH_TEST_DATABASE_URL must be a valid PostgreSQL connection URL.')
}

if (!testDatabaseName.toLowerCase().includes('test')) {
  throw new Error('Authentication tests require a dedicated database with "test" in its name.')
}

if (Buffer.byteLength(authTestSecret, 'utf8') < 32) {
  throw new Error('AUTH_TEST_JWT_SECRET must be at least 32 bytes.')
}

process.env.DATABASE_URL = authTestDatabaseUrl
process.env.JWT_SECRET = authTestSecret
process.env.CLIENT_ORIGIN = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const bcrypt = require('bcrypt')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const { AUTH_COOKIE_NAME, SESSION_TTL_SECONDS } = require('../src/config/auth')
const { pool } = require('../src/config/database')

test('authentication API integration', async (context) => {
  const email = `auth-test-${crypto.randomUUID()}@example.test`
  const password = crypto.randomBytes(24).toString('base64url')
  const incorrectPassword = crypto.randomBytes(24).toString('base64url')
  const invalidRequestPassword = crypto.randomBytes(24).toString('hex')
  let userId
  let cookie
  let server

  try {
    const schema = await pool.query(
      `SELECT to_regclass('public.users') AS users,
              to_regclass('public.auth_sessions') AS auth_sessions`,
    )
    assert.ok(schema.rows[0].users, 'Run database migrations before auth tests.')
    assert.ok(schema.rows[0].auth_sessions, 'Run database migrations before auth tests.')

    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    const baseUrl = `http://127.0.0.1:${server.address().port}`

    function request(path, options = {}) {
      return fetch(`${baseUrl}${path}`, options)
    }

    function post(path, body, headers = {}) {
      return request(path, {
        method: 'POST',
        headers: { 'content-type': 'application/json', ...headers },
        body: JSON.stringify(body),
      })
    }

    await context.test('validates missing and malformed inputs', async () => {
      const missing = await post('/api/auth/register', {})
      assert.equal(missing.status, 400)
      const missingBody = await missing.json()
      assert.deepEqual(Object.keys(missingBody.fields).sort(), [
        'email',
        'name',
        'password',
      ])

      const invalid = await post('/api/auth/register', {
        name: 'Test User',
        email: 'not-an-email',
        password: invalidRequestPassword,
      })
      assert.equal(invalid.status, 400)
      assert.doesNotMatch(JSON.stringify(await invalid.json()), new RegExp(invalidRequestPassword))

      const missingLogin = await post('/api/auth/login', {
        email: 'user@example.test',
      })
      assert.equal(missingLogin.status, 400)
    })

    await context.test('registers a normalized user with a bcrypt password hash', async () => {
      const response = await post('/api/auth/register', {
        name: '  Auth Test User  ',
        email: email.toUpperCase(),
        password,
      })

      assert.equal(response.status, 201)
      const body = await response.json()
      userId = body.user.id
      assert.equal(body.user.name, 'Auth Test User')
      assert.equal(body.user.email, email)
      assert.equal('password_hash' in body.user, false)
      assert.equal('password' in body.user, false)

      const stored = await pool.query(
        'SELECT email, password_hash FROM users WHERE id = $1',
        [userId],
      )
      assert.equal(stored.rows[0].email, email)
      assert.notEqual(stored.rows[0].password_hash, password)
      assert.equal(await bcrypt.compare(password, stored.rows[0].password_hash), true)
    })

    await context.test('rejects duplicate email addresses case-insensitively', async () => {
      const response = await post('/api/auth/register', {
        name: 'Duplicate User',
        email: email.toUpperCase(),
        password,
      })

      assert.equal(response.status, 409)
      assert.equal(
        (await response.json()).error,
        'An account with this email already exists.',
      )
    })

    await context.test('rejects incorrect credentials with a generic message', async () => {
      const response = await post('/api/auth/login', {
        email,
        password: incorrectPassword,
      })

      assert.equal(response.status, 401)
      assert.equal((await response.json()).error, 'Invalid email or password.')
    })

    await context.test('sets an HttpOnly, SameSite cookie after successful login', async () => {
      const response = await post('/api/auth/login', {
        email: email.toUpperCase(),
        password,
      })

      assert.equal(response.status, 200)
      const body = await response.json()
      assert.equal(body.user.id, userId)
      assert.equal('password_hash' in body.user, false)

      const setCookie = response.headers.get('set-cookie')
      assert.ok(setCookie?.includes(`${AUTH_COOKIE_NAME}=`))
      assert.match(setCookie, /HttpOnly/i)
      assert.match(setCookie, /SameSite=Lax/i)
      assert.match(setCookie, /Path=\/api/i)
      assert.match(setCookie, new RegExp(`Max-Age=${SESSION_TTL_SECONDS}`))
      assert.doesNotMatch(setCookie, /; Secure(?:;|$)/i)
      cookie = setCookie.split(';')[0]

      const token = cookie.slice(cookie.indexOf('=') + 1)
      const claims = jwt.verify(token, authTestSecret, { algorithms: ['HS256'] })
      assert.equal(claims.sub, userId)
      assert.equal(typeof claims.jti, 'string')

      const previousNodeEnv = process.env.NODE_ENV
      try {
        process.env.NODE_ENV = 'production'
        const productionLogin = await post('/api/auth/login', { email, password })
        assert.equal(productionLogin.status, 200)
        assert.match(productionLogin.headers.get('set-cookie'), /; Secure(?:;|$)/i)
      } finally {
        process.env.NODE_ENV = previousNodeEnv
      }
    })

    await context.test('requires a valid, active session for the profile endpoint', async () => {
      const unauthenticated = await request('/api/auth/me')
      assert.equal(unauthenticated.status, 401)

      const authenticated = await request('/api/auth/me', {
        headers: { cookie },
      })
      assert.equal(authenticated.status, 200)
      assert.equal((await authenticated.json()).user.id, userId)

      const invalidToken = await request('/api/auth/me', {
        headers: { cookie: `${AUTH_COOKIE_NAME}=not-a-valid-jwt` },
      })
      assert.equal(invalidToken.status, 401)

      const expiredToken = jwt.sign(
        { jti: crypto.randomUUID() },
        authTestSecret,
        { algorithm: 'HS256', subject: userId, expiresIn: -1 },
      )
      const expired = await request('/api/auth/me', {
        headers: { cookie: `${AUTH_COOKIE_NAME}=${expiredToken}` },
      })
      assert.equal(expired.status, 401)
    })

    await context.test('clears and revokes the login session on logout', async () => {
      const response = await post('/api/auth/logout', {}, { cookie })

      assert.equal(response.status, 204)
      assert.match(response.headers.get('set-cookie'), /Expires=/i)

      const replayedSession = await request('/api/auth/me', {
        headers: { cookie },
      })
      assert.equal(replayedSession.status, 401)
    })

    await context.test('allows credentialed CORS from the configured client origin', async () => {
      const response = await request('/api/auth/me', {
        method: 'OPTIONS',
        headers: {
          origin: 'http://localhost:5173',
          'access-control-request-method': 'GET',
        },
      })

      assert.equal(response.status, 204)
      assert.equal(
        response.headers.get('access-control-allow-origin'),
        'http://localhost:5173',
      )
      assert.equal(response.headers.get('access-control-allow-credentials'), 'true')
    })

    await context.test('rate limits repeated authentication requests', async () => {
      let lastResponse
      for (let attempt = 0; attempt < 35; attempt += 1) {
        lastResponse = await post('/api/auth/login', {})
      }

      assert.equal(lastResponse.status, 429)
      assert.equal(
        (await lastResponse.json()).error,
        'Too many authentication attempts. Try again later.',
      )
    })
  } finally {
    await pool.query('DELETE FROM users WHERE email = $1', [email])

    if (server) {
      server.closeAllConnections()
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    }

    await pool.end()
  }
})
