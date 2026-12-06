const assert = require('node:assert/strict')
const { spawn } = require('node:child_process')
const crypto = require('node:crypto')
const jwt = require('jsonwebtoken')
const net = require('node:net')
const path = require('node:path')
const { test } = require('node:test')

const authTestDatabaseUrl = process.env.AUTH_TEST_DATABASE_URL
const authTestSecret = process.env.AUTH_TEST_JWT_SECRET

if (!authTestDatabaseUrl || !authTestSecret) {
  throw new Error(
    'Set AUTH_TEST_DATABASE_URL and AUTH_TEST_JWT_SECRET before running campaign integration tests.',
  )
}

let testDatabaseName
try {
  testDatabaseName = decodeURIComponent(new URL(authTestDatabaseUrl).pathname.slice(1))
} catch {
  throw new Error('AUTH_TEST_DATABASE_URL must be a valid PostgreSQL connection URL.')
}

if (!testDatabaseName.toLowerCase().includes('test')) {
  throw new Error('Campaign tests require a dedicated database with "test" in its name.')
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

test('campaign API integration', async (context) => {
  const suffix = crypto.randomUUID()
  const ownerEmail = `campaign-test-owner-${suffix}@example.test`
  const otherEmail = `campaign-test-other-${suffix}@example.test`
  const userIds = []
  let server
  let ownerCookie
  let otherCookie
  let ownerLeadIds = []
  let otherLeadId
  let primaryCampaignId
  let otherCampaignId
  let ownRecipientId

  async function startServer() {
    server = app.listen(0)
    await new Promise((resolve) => server.once('listening', resolve))
    return `http://127.0.0.1:${server.address().port}`
  }

  async function stopServer() {
    if (!server) {
      return
    }

    server.closeAllConnections()
    await new Promise((resolve, reject) =>
      server.close((error) => (error ? reject(error) : resolve())),
    )
    server = null
  }

  try {
    const schema = await pool.query(
      `SELECT to_regclass('public.campaigns') AS campaigns,
              to_regclass('public.campaign_recipients') AS recipients,
              to_regclass('public.leads') AS leads,
              to_regclass('public.auth_sessions') AS auth_sessions`,
    )
    for (const table of ['campaigns', 'recipients', 'leads', 'auth_sessions']) {
      assert.ok(schema.rows[0][table], `Run database migrations before campaign tests.`)
    }

    const campaignColumns = await pool.query(
      `SELECT column_name
       FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'campaigns'`,
    )
    const columnNames = new Set(campaignColumns.rows.map((row) => row.column_name))
    for (const column of ['subject', 'body']) {
      assert.ok(columnNames.has(column), `Missing campaigns.${column}; run migrations.`)
    }

    const insertedUsers = await pool.query(
      `INSERT INTO users (name, email, password_hash)
       VALUES ('Campaign Test Owner', $1, 'test-hash'),
              ('Campaign Test Other', $2, 'test-hash')
       RETURNING id, email`,
      [ownerEmail, otherEmail],
    )
    const owner = insertedUsers.rows.find((row) => row.email === ownerEmail)
    const other = insertedUsers.rows.find((row) => row.email === otherEmail)
    assert.ok(owner)
    assert.ok(other)
    userIds.push(owner.id, other.id)

    const leads = await pool.query(
      `INSERT INTO leads (
         user_id, name, first_name, last_name, email, company
       )
       VALUES
         ($1, 'Avery Alpha', 'Avery', 'Alpha', $2, 'Alpha Works'),
         ($1, 'Blair Beta', 'Blair', 'Beta', $3, 'Beta Systems'),
         ($1, 'Casey Gamma', 'Casey', 'Gamma', $4, 'Gamma Labs'),
         ($5, 'Private Lead', 'Private', 'Lead', $6, 'Other Company')
       RETURNING id, email`,
      [
        owner.id,
        `avery-${suffix}@example.test`,
        `blair-${suffix}@example.test`,
        `casey-${suffix}@example.test`,
        other.id,
        `private-${suffix}@example.test`,
      ],
    )
    ownerLeadIds = leads.rows
      .filter((lead) => lead.email !== `private-${suffix}@example.test`)
      .map((lead) => lead.id)
    otherLeadId = leads.rows.find(
      (lead) => lead.email === `private-${suffix}@example.test`,
    ).id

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

    ownerCookie = await createSession(owner.id)
    otherCookie = await createSession(other.id)
    let baseUrl = await startServer()

    function request(path, options = {}) {
      return fetch(`${baseUrl}${path}`, options)
    }

    function jsonRequest(path, method, body, cookie = ownerCookie) {
      return request(path, {
        method,
        headers: {
          'content-type': 'application/json',
          ...(cookie ? { cookie } : {}),
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      })
    }

    function authHeaders(cookie = ownerCookie) {
      return cookie ? { cookie } : {}
    }

    const campaignInput = (overrides = {}) => ({
      name: 'Autumn outreach',
      description: 'First pass',
      subject: 'An introduction',
      body: 'Hello {{firstName}},',
      ...overrides,
    })

    await context.test('requires authentication and validates campaign input', async () => {
      const unauthorized = await request('/api/campaigns')
      assert.equal(unauthorized.status, 401)

      const missing = await jsonRequest('/api/campaigns', 'POST', {})
      assert.equal(missing.status, 400)
      const missingBody = await missing.json()
      assert.ok(missingBody.fields.name)
      assert.ok(missingBody.fields.subject)
      assert.ok(missingBody.fields.body)

      const invalid = await jsonRequest(
        '/api/campaigns',
        'POST',
        campaignInput({ status: 'sending' }),
      )
      assert.equal(invalid.status, 400)
      assert.ok((await invalid.json()).fields.status)
    })

    await context.test('creates campaigns with PostgreSQL-backed drafts', async () => {
      const response = await jsonRequest(
        '/api/campaigns',
        'POST',
        campaignInput({ name: '  Autumn outreach  ' }),
      )
      assert.equal(response.status, 201)
      const body = await response.json()
      primaryCampaignId = body.campaign.id
      assert.equal(body.campaign.name, 'Autumn outreach')
      assert.equal(body.campaign.status, 'draft')
      assert.equal(body.campaign.recipientCount, 0)

      const stored = await pool.query(
        `SELECT user_id, name, subject, body, status
         FROM campaigns WHERE id = $1`,
        [primaryCampaignId],
      )
      assert.equal(stored.rows[0].user_id, owner.id)
      assert.equal(stored.rows[0].name, 'Autumn outreach')
      assert.equal(stored.rows[0].subject, 'An introduction')
      assert.equal(stored.rows[0].body, 'Hello {{firstName}},')
      assert.equal(stored.rows[0].status, 'draft')
    })

    await context.test('filters, searches, paginates, and scopes campaign listings', async () => {
      const scheduled = await jsonRequest(
        '/api/campaigns',
        'POST',
        campaignInput({ name: 'Spring planning', status: 'scheduled' }),
      )
      assert.equal(scheduled.status, 201)
      const draft = await jsonRequest(
        '/api/campaigns',
        'POST',
        campaignInput({ name: 'Spring sequence' }),
      )
      assert.equal(draft.status, 201)
      const secondDraft = await jsonRequest(
        '/api/campaigns',
        'POST',
        campaignInput({ name: 'Spring follow-up' }),
      )
      assert.equal(secondDraft.status, 201)

      const response = await request(
        '/api/campaigns?status=draft&search=Spring&limit=1&page=2',
        { headers: authHeaders() },
      )
      assert.equal(response.status, 200)
      const body = await response.json()
      assert.equal(body.pagination.total, 2)
      assert.equal(body.pagination.totalPages, 2)
      assert.equal(body.pagination.page, 2)
      assert.equal(body.campaigns.length, 1)
      assert.equal(body.campaigns[0].name, 'Spring sequence')

      const scheduledOnly = await request('/api/campaigns?status=scheduled', {
        headers: authHeaders(),
      })
      assert.equal((await scheduledOnly.json()).campaigns[0].name, 'Spring planning')

      const invalidStatus = await request('/api/campaigns?status=unknown', {
        headers: authHeaders(),
      })
      assert.equal(invalidStatus.status, 400)
      const invalidPage = await request('/api/campaigns?page=0', {
        headers: authHeaders(),
      })
      assert.equal(invalidPage.status, 400)

      const otherList = await request('/api/campaigns', {
        headers: authHeaders(otherCookie),
      })
      assert.equal((await otherList.json()).pagination.total, 0)
    })

    await context.test('updates campaign details and supports metadata-only statuses', async () => {
      const response = await jsonRequest(
        `/api/campaigns/${primaryCampaignId}`,
        'PUT',
        campaignInput({
          name: 'Autumn outreach revised',
          description: 'Updated outline',
          subject: 'A new introduction',
          body: 'A plain-text draft.',
          status: 'paused',
        }),
      )
      assert.equal(response.status, 200)
      const body = await response.json()
      assert.equal(body.campaign.name, 'Autumn outreach revised')
      assert.equal(body.campaign.status, 'paused')
      assert.equal(body.campaign.subject, 'A new introduction')

      const events = await pool.query('SELECT count(*)::integer AS total FROM email_events')
      assert.equal(events.rows[0].total, 0)
    })

    await context.test('adds owned leads transactionally and skips duplicates', async () => {
      const created = await jsonRequest(
        `/api/campaigns/${primaryCampaignId}/recipients`,
        'POST',
        { leadIds: ownerLeadIds.slice(0, 2) },
      )
      assert.equal(created.status, 200)
      assert.deepEqual(await created.json(), {
        added: 2,
        skipped: 0,
        recipientCount: 2,
      })

      const repeated = await jsonRequest(
        `/api/campaigns/${primaryCampaignId}/recipients`,
        'POST',
        { leadIds: [ownerLeadIds[0], ownerLeadIds[0], ownerLeadIds[1]] },
      )
      assert.equal(repeated.status, 200)
      assert.deepEqual(await repeated.json(), {
        added: 0,
        skipped: 3,
        recipientCount: 2,
      })

      const foreignLead = await jsonRequest(
        `/api/campaigns/${primaryCampaignId}/recipients`,
        'POST',
        { leadIds: [ownerLeadIds[2], otherLeadId] },
      )
      assert.equal(foreignLead.status, 404)

      const emptySelection = await jsonRequest(
        `/api/campaigns/${primaryCampaignId}/recipients`,
        'POST',
        { leadIds: [] },
      )
      assert.equal(emptySelection.status, 400)

      const count = await pool.query(
        'SELECT count(*)::integer AS total FROM campaign_recipients WHERE campaign_id = $1',
        [primaryCampaignId],
      )
      assert.equal(count.rows[0].total, 2)
    })

    await context.test('lists, searches, paginates, and removes recipients', async () => {
      const response = await request(
        `/api/campaigns/${primaryCampaignId}/recipients?search=Alpha`,
        { headers: authHeaders() },
      )
      assert.equal(response.status, 200)
      const body = await response.json()
      assert.equal(body.pagination.total, 1)
      assert.equal(body.recipients[0].name, 'Avery Alpha')
      ownRecipientId = body.recipients[0].recipientId

      const secondPage = await request(
        `/api/campaigns/${primaryCampaignId}/recipients?page=2&limit=1`,
        { headers: authHeaders() },
      )
      assert.equal((await secondPage.json()).pagination.totalPages, 2)

      const removed = await request(
        `/api/campaigns/${primaryCampaignId}/recipients/${ownRecipientId}`,
        { method: 'DELETE', headers: authHeaders() },
      )
      assert.equal(removed.status, 204)

      const afterRemoval = await request(
        `/api/campaigns/${primaryCampaignId}/recipients`,
        { headers: authHeaders() },
      )
      assert.equal((await afterRemoval.json()).pagination.total, 1)
    })

    await context.test('enforces campaign and lead ownership for another account', async () => {
      const created = await jsonRequest(
        '/api/campaigns',
        'POST',
        campaignInput({ name: 'Private campaign' }),
        otherCookie,
      )
      assert.equal(created.status, 201)
      otherCampaignId = (await created.json()).campaign.id

      const addOwnerLead = await jsonRequest(
        `/api/campaigns/${otherCampaignId}/recipients`,
        'POST',
        { leadIds: [ownerLeadIds[0]] },
        otherCookie,
      )
      assert.equal(addOwnerLead.status, 404)

      const foreignRead = await request(`/api/campaigns/${otherCampaignId}`, {
        headers: authHeaders(),
      })
      assert.equal(foreignRead.status, 404)

      const foreignRecipients = await request(
        `/api/campaigns/${otherCampaignId}/recipients`,
        { headers: authHeaders() },
      )
      assert.equal(foreignRecipients.status, 404)

      const foreignUpdate = await jsonRequest(
        `/api/campaigns/${otherCampaignId}`,
        'PUT',
        campaignInput({ status: 'draft' }),
      )
      assert.equal(foreignUpdate.status, 404)

      const foreignDelete = await request(`/api/campaigns/${otherCampaignId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      assert.equal(foreignDelete.status, 404)

      const foreignRecipientDelete = await request(
        `/api/campaigns/${otherCampaignId}/recipients/${ownRecipientId}`,
        { method: 'DELETE', headers: authHeaders() },
      )
      assert.equal(foreignRecipientDelete.status, 404)

      const otherRecipients = await request(
        `/api/campaigns/${otherCampaignId}/recipients`,
        { headers: authHeaders(otherCookie) },
      )
      assert.equal((await otherRecipients.json()).pagination.total, 0)
    })

    await context.test('retains campaign data after restarting the API process', async () => {
      await stopServer()
      const portProbe = net.createServer()
      await new Promise((resolve, reject) => {
        portProbe.once('error', reject)
        portProbe.listen(0, '127.0.0.1', resolve)
      })
      const port = portProbe.address().port
      await new Promise((resolve, reject) =>
        portProbe.close((error) => (error ? reject(error) : resolve())),
      )

      const restartedServer = spawn(
        process.execPath,
        [path.join(__dirname, '..', 'src', 'index.js')],
        {
          env: {
            ...process.env,
            DATABASE_URL: authTestDatabaseUrl,
            JWT_SECRET: authTestSecret,
            NODE_ENV: 'test',
            PORT: String(port),
          },
          stdio: 'ignore',
        },
      )
      let startupError
      restartedServer.once('error', (error) => {
        startupError = error
      })
      baseUrl = `http://127.0.0.1:${port}`

      try {
        let response
        for (let attempt = 0; attempt < 50; attempt += 1) {
          if (startupError) {
            throw startupError
          }
          if (restartedServer.exitCode !== null) {
            throw new Error(
              `Restarted API process exited with code ${restartedServer.exitCode}.`,
            )
          }

          try {
            response = await request(`/api/campaigns/${primaryCampaignId}`, {
              headers: authHeaders(),
            })
            break
          } catch (error) {
            if (!(error instanceof TypeError)) {
              throw error
            }
            await new Promise((resolve) => setTimeout(resolve, 100))
          }
        }

        assert.ok(response, 'Restarted API process did not become available.')
        assert.equal(response.status, 200)
        const campaign = (await response.json()).campaign
        assert.equal(campaign.name, 'Autumn outreach revised')
        assert.equal(campaign.status, 'paused')
        assert.equal(campaign.recipientCount, 1)
      } finally {
        if (restartedServer.exitCode === null && restartedServer.signalCode === null) {
          const processExited = new Promise((resolve, reject) => {
            const timeout = setTimeout(() => {
              restartedServer.kill('SIGKILL')
              reject(new Error('Restarted API process did not shut down.'))
            }, 5000)
            restartedServer.once('exit', () => {
              clearTimeout(timeout)
              resolve()
            })
          })
          restartedServer.kill('SIGTERM')
          await processExited
        }
        baseUrl = await startServer()
      }
    })

    await context.test('deletes an owned campaign and cascades recipient rows', async () => {
      const response = await request(`/api/campaigns/${primaryCampaignId}`, {
        method: 'DELETE',
        headers: authHeaders(),
      })
      assert.equal(response.status, 204)

      const missing = await request(`/api/campaigns/${primaryCampaignId}`, {
        headers: authHeaders(),
      })
      assert.equal(missing.status, 404)

      const remainingRecipients = await pool.query(
        'SELECT count(*)::integer AS total FROM campaign_recipients WHERE campaign_id = $1',
        [primaryCampaignId],
      )
      assert.equal(remainingRecipients.rows[0].total, 0)
    })
  } finally {
    await stopServer()

    if (userIds.length > 0) {
      await pool.query('DELETE FROM users WHERE id = ANY($1::uuid[])', [userIds])
    }

    await pool.end()
  }
})
