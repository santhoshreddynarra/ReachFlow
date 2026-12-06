const { pool } = require('../config/database')

class LeadError extends Error {
  constructor(message, statusCode) {
    super(message)
    this.statusCode = statusCode
  }
}

function leadFromRow(row) {
  return {
    id: row.id,
    firstName: row.firstName,
    lastName: row.lastName,
    email: row.email,
    company: row.company,
    jobTitle: row.jobTitle,
    website: row.website,
    industry: row.industry,
    location: row.location,
    notes: row.notes,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

function leadColumns() {
  return `id,
          first_name AS "firstName",
          last_name AS "lastName",
          email,
          company,
          job_title AS "jobTitle",
          website,
          industry,
          location,
          notes,
          status,
          created_at AS "createdAt",
          updated_at AS "updatedAt"`
}

function leadName({ firstName, lastName }) {
  return `${firstName} ${lastName}`.trim()
}

function handleDuplicateEmail(error) {
  if (error.code === '23505') {
    throw new LeadError('A lead with this email already exists.', 409)
  }
  throw error
}

async function listLeads(userId, { page, limit, search }) {
  const pattern = `%${search}%`
  const values = [userId, pattern]
  const where = `user_id = $1
    AND ($2 = '%%'
      OR first_name ILIKE $2
      OR last_name ILIKE $2
      OR name ILIKE $2
      OR email ILIKE $2
      OR company ILIKE $2)`
  const count = await pool.query(
    `SELECT count(*)::integer AS total FROM leads WHERE ${where}`,
    values,
  )
  const result = await pool.query(
    `SELECT ${leadColumns()}
     FROM leads
     WHERE ${where}
     ORDER BY created_at DESC, id DESC
     LIMIT $3 OFFSET $4`,
    [...values, limit, (page - 1) * limit],
  )

  return {
    leads: result.rows.map(leadFromRow),
    pagination: {
      page,
      limit,
      total: count.rows[0].total,
      totalPages: Math.ceil(count.rows[0].total / limit),
    },
  }
}

async function getLead(userId, leadId) {
  const result = await pool.query(
    `SELECT ${leadColumns()}
     FROM leads
     WHERE id = $1 AND user_id = $2`,
    [leadId, userId],
  )

  if (result.rowCount !== 1) {
    throw new LeadError('Lead not found.', 404)
  }

  return leadFromRow(result.rows[0])
}

async function createLead(userId, input) {
  try {
    const result = await pool.query(
      `INSERT INTO leads (
         user_id, name, first_name, last_name, email, company, job_title,
         website, industry, location, notes
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
       RETURNING ${leadColumns()}`,
      [
        userId,
        leadName(input),
        input.firstName,
        input.lastName,
        input.email,
        input.company,
        input.jobTitle,
        input.website,
        input.industry,
        input.location,
        input.notes,
      ],
    )
    return leadFromRow(result.rows[0])
  } catch (error) {
    handleDuplicateEmail(error)
  }
}

async function updateLead(userId, leadId, input) {
  try {
    const result = await pool.query(
      `UPDATE leads
       SET name = $3,
           first_name = $4,
           last_name = $5,
           email = $6,
           company = $7,
           job_title = $8,
           website = $9,
           industry = $10,
           location = $11,
           notes = $12,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND user_id = $2
       RETURNING ${leadColumns()}`,
      [
        leadId,
        userId,
        leadName(input),
        input.firstName,
        input.lastName,
        input.email,
        input.company,
        input.jobTitle,
        input.website,
        input.industry,
        input.location,
        input.notes,
      ],
    )

    if (result.rowCount !== 1) {
      throw new LeadError('Lead not found.', 404)
    }

    return leadFromRow(result.rows[0])
  } catch (error) {
    handleDuplicateEmail(error)
  }
}

async function deleteLead(userId, leadId) {
  const result = await pool.query(
    'DELETE FROM leads WHERE id = $1 AND user_id = $2',
    [leadId, userId],
  )

  if (result.rowCount !== 1) {
    throw new LeadError('Lead not found.', 404)
  }
}

module.exports = {
  LeadError,
  createLead,
  deleteLead,
  getLead,
  listLeads,
  updateLead,
}
