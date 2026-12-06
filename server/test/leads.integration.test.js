const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const jwt = require('jsonwebtoken')
const { test } = require('node:test')

const authTestDatabaseUrl = process.env.AUTH_TEST_DATABASE_URL
const authTestSecret = process.env.AUTH_TEST_JWT_SECRET

if (!authTestDatabaseUrl || !authTestSecret) {
  throw new Error(
    'Set AUTH_TEST_DATABASE_URL and AUTH_TEST_JWT_SECRET before running lead integration tests.',
  )
}

let testDatabaseName
try {
  testDatabaseName = decodeURIComponent(new URL(authTestDatabaseUrl).pathname.slice(1))
} catch {
  throw new Error('AUTH_TEST_DATABASE_URL must be a valid PostgreSQL connection URL.')
}

if (!testDatabaseName.toLowerCase().includes('test')) {
  throw new Error('Lead tests require a dedicated database with "test" in its name.')
}

if (Buffer.byteLength(authTestSecret, 'utf8') < 32) {
  throw new Error('AUTH_TEST_JWT_SECRET must be at least 32 bytes.')
}

process.env.DATABASE_URL = authTestDatabaseUrl
process.env.JWT_SECRET = authTestSecret
process.env.CLIENT_ORIGIN = 'http://localhost:5173'
process.env.NODE_ENV = 'test'

const app = require('../src/app')
const { AUTH_COOKIE_NAME, SESSION_TTL_SECONDS } = require('../src/config/auth')
const { pool } = require('../src/config/database')

test('lead API integration', async (context) => {
  const suffix = crypto.randomUUID()
  const userEmails = [
    `leads-test-owner-${suffix}@example.test`,
    `leads-test-other-${suffix}@example.test`,
  ]
  const userIds = []
  let server
  let ownerCookie
  let otherCookie
  let ownLeadId

  try {
    const schema = await pool.query(
      `SELECT to_regclass('public.users') AS users,
              to_regclass('public.leads') AS leads,
              to_regclass('public.auth_sessions') AS auth_sessions`,
    )
    assert.ok(schema.rows[0].users, 'Run database migrations before lead tests.')
    assert.ok(schema.rows[0].leads, 'Run database migrations before lead tests.')
    assert.ok(schema.rows[0].auth_sessions, 'Run database migrations before lead tests.')

    const leadColumns = await pool.query(
      `SELECT column_name
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'leads'`,
    )
    const columnNames = new Set(leadColumns.rows.map((row) => row.column_name))
    for (const column of ['first_name', 'last_name', 'industry', 'location', 'status']) {
      assert.ok(columnNames.has(column), `Missing leads.${column}; run migrations.`)
    }

    const insertedUsers = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ('Lead Test Owner', $1, 'test-hash'),
              ('Lead Test Other', $2, 'test-hash')
       RETURNING id, email`,
      userEmails,
    )
    for (const email of userEmails) {
      const user = insertedUsers.rows.find((row) => row.email === email)
      assert.ok(user)
      userIds.push(user.id)
    }

    async function createSession(userId) {
      const tokenId = crypto.randomUUID()
      const expiresAt = new Date(
        (Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS) * 1000,
      )
      const token = jwt.sign(
        { jti: tokenId },
        authTestSecret,
        {
          algorithm: 'HS256',
          subject: userId,
          expiresIn: SESSION_TTL_SECONDS,
        },
      )
      await pool.query(
        `INSERT INTO auth_sessions (user_id, token_id, expires_at)
         VALUES ($1, $2, $3)`,
        [userId, tokenId, expiresAt],
      )
      return `${AUTH_COOKIE_NAME}=${token}`
    }

    ownerCookie = await createSession(userIds[0])
    otherCookie = await createSession(userIds[1])

    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    const baseUrl = `http://127.0.0.1:${server.address().port}`

    function request(path, options = {}) {
      return fetch(`${baseUrl}${path}`, options)
    }

    function post(path, body, cookie = ownerCookie) {
      return request(path, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          ...(cookie ? { cookie } : {}),
        },
        body: JSON.stringify(body),
      })
    }

    function authHeaders(cookie = ownerCookie) {
      return cookie ? { cookie } : {}
    }

    await context.test('requires an authenticated owner for lead endpoints', async () => {
      const response = await request('/api/leads')
      assert.equal(response.status, 401)

      const importResponse = await request('/api/leads/import', { method: 'POST' })
      assert.equal(importResponse.status, 401)
    })

    await context.test('validates required fields and email format', async () => {
      const missing = await post('/api/leads', {})
      assert.equal(missing.status, 400)
      const missingBody = await missing.json()
      assert.ok(missingBody.fields.firstName)
      assert.ok(missingBody.fields.lastName)
      assert.ok(missingBody.fields.email)

      const invalid = await post('/api/leads', {
        firstName: 'Test',
        lastName: 'Contact',
        email: 'not-an-email',
      })
      assert.equal(invalid.status, 400)
      assert.ok((await invalid.json()).fields.email)
    })

    await context.test('creates and lists a normalized owner-scoped lead', async () => {
      const response = await post('/api/leads', {
        firstName: '  Ada ',
        lastName: ' Lovelace ',
        email: ' ADA@Example.test ',
        company: 'Analytical Engines',
        jobTitle: 'Mathematician',
        website: 'https://example.test',
        industry: 'Technology',
        location: 'London',
        notes: 'First program',
      })

      assert.equal(response.status, 201)
      const body = await response.json()
      ownLeadId = body.lead.id
      assert.equal(body.lead.firstName, 'Ada')
      assert.equal(body.lead.lastName, 'Lovelace')
      assert.equal(body.lead.email, 'ada@example.test')
      assert.equal(body.lead.status, 'new')
      assert.equal('userId' in body.lead, false)

      const stored = await pool.query(
        'SELECT user_id, name, email FROM leads WHERE id = $1',
        [ownLeadId],
      )
      assert.equal(stored.rows[0].user_id, userIds[0])
      assert.equal(stored.rows[0].name, 'Ada Lovelace')
      assert.equal(stored.rows[0].email, 'ada@example.test')

      const listing = await request('/api/leads?search=analytical', {
        headers: authHeaders(),
      })
      assert.equal(listing.status, 200)
      const listBody = await listing.json()
      assert.equal(listBody.pagination.total, 1)
      assert.equal(listBody.leads[0].id, ownLeadId)
    })

    await context.test('rejects duplicate emails case-insensitively', async () => {
      const response = await post('/api/leads', {
        firstName: 'Another',
        lastName: 'Contact',
        email: 'ADA@example.test',
      })
      assert.equal(response.status, 409)
    })

    await context.test('supports searching and paginating owner leads', async () => {
      await pool.query(
        `INSERT INTO leads (user_id, name, first_name, last_name, email, company)
         SELECT $1,
                'Page ' || series,
                'Page',
                series::text,
                'page-' || series || '@example.test',
                'Pagination Co'
         FROM generate_series(1, 26) AS series`,
        [userIds[0]],
      )

      const response = await request('/api/leads?page=2&limit=10&search=PAGE', {
        headers: authHeaders(),
      })
      assert.equal(response.status, 200)
      const body = await response.json()
      assert.equal(body.pagination.page, 2)
      assert.equal(body.pagination.limit, 10)
      assert.equal(body.pagination.total, 26)
      assert.equal(body.pagination.totalPages, 3)
      assert.equal(body.leads.length, 10)

      const invalidPage = await request('/api/leads?page=0', {
        headers: authHeaders(),
      })
      assert.equal(invalidPage.status, 400)
    })

    await context.test('updates a lead and prevents cross-user access', async () => {
      const update = await request(`/api/leads/${ownLeadId}`, {
        method: 'PUT',
        headers: { 'content-type': 'application/json', ...authHeaders() },
        body: JSON.stringify({
          firstName: 'Ada',
          lastName: 'Byron',
          email: 'ada@example.test',
          company: 'New Company',
          jobTitle: 'Engineer',
        }),
      })
      assert.equal(update.status, 200)
      assert.equal((await update.json()).lead.lastName, 'Byron')

      for (const options of [
        { method: 'GET', headers: authHeaders(otherCookie) },
        {
          method: 'PUT',
          headers: { 'content-type': 'application/json', ...authHeaders(otherCookie) },
          body: JSON.stringify({
            firstName: 'Attempt',
            lastName: 'Update',
            email: 'attempt@example.test',
          }),
        },
        { method: 'DELETE', headers: authHeaders(otherCookie) },
      ]) {
        const response = await request(`/api/leads/${ownLeadId}`, options)
        assert.equal(response.status, 404)
      }

      const list = await request('/api/leads?search=Page', {
        headers: authHeaders(otherCookie),
      })
      assert.equal((await list.json()).pagination.total, 0)
    })

    await context.test('imports valid rows and reports invalid and duplicate rows', async () => {
      const csv = [
        'First Name,Last Name,Email,Company,Job Title',
        'Grace,Hopper,GRACE@example.test,Navy,Admiral',
        '',
        'Alan,Turing,invalid-email,Computing,Researcher',
        'Grace,Duplicate,grace@example.test,Navy,Researcher',
        'Ada,Existing,ada@example.test,Analytical Engines,Mathematician',
      ].join('\n')
      const form = new FormData()
      form.append('file', new Blob([csv], { type: 'text/csv' }), 'contacts.csv')

      const response = await request('/api/leads/import', {
        method: 'POST',
        headers: authHeaders(),
        body: form,
      })

      assert.equal(response.status, 200)
      const body = await response.json()
      assert.deepEqual(body.summary, {
        totalRows: 5,
        imported: 1,
        skipped: 3,
        failed: 1,
      })
      assert.equal(body.rows[0].status, 'imported')
      assert.equal(body.rows[1].status, 'skipped')
      assert.equal(body.rows[2].status, 'failed')
      assert.ok(body.rows[2].errors.email)
      assert.equal(body.rows[3].status, 'skipped')
      assert.equal(body.rows[4].status, 'skipped')

      const imported = await pool.query(
        'SELECT user_id, email FROM leads WHERE lower(email) = $1',
        ['grace@example.test'],
      )
      assert.equal(imported.rowCount, 1)
      assert.equal(imported.rows[0].user_id, userIds[0])
    })

    await context.test('rejects malformed, unsupported, and oversized CSV files', async () => {
      async function upload(filename, contents) {
        const form = new FormData()
        form.append('file', new Blob([contents], { type: 'text/csv' }), filename)
        return request('/api/leads/import', {
          method: 'POST',
          headers: authHeaders(),
          body: form,
        })
      }

      const malformed = await upload(
        'broken.csv',
        'First Name,Last Name,Email\n"Unclosed,Quote,user@example.test',
      )
      assert.equal(malformed.status, 400)

      const unsupported = await upload(
        'contacts.txt',
        'First Name,Last Name,Email\nTest,Contact,test@example.test',
      )
      assert.equal(unsupported.status, 400)

      const oversized = await upload(
        'large.csv',
        `First Name,Last Name,Email\n${'a'.repeat(5 * 1024 * 1024)}`,
      )
      assert.equal(oversized.status, 413)
    })

    await context.test('deletes only an owned lead and returns not found afterward', async () => {
      const response = await request(`/api/leads/${ownLeadId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      assert.equal(response.status, 204)

      const missing = await request(`/api/leads/${ownLeadId}`, {
        headers: authHeaders(),
      })
      assert.equal(missing.status, 404)
    })
  } finally {
    if (server) {
      server.closeAllConnections()
      await new Promise((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      )
    }

    if (userIds.length > 0) {
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds])
    }

    await pool.end()
  }
})
