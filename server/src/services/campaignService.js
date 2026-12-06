const { pool } = require('../config/database')

class CampaignError extends Error {
  constructor(message, statusCode) {
    super(message)
    this.statusCode = statusCode
  }
}

function campaignColumns() {
  return `id,
          name,
          description,
          subject,
          body,
          status,
          created_at AS "createdAt",
          updated_at AS "updatedAt"`
}

function campaignFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    subject: row.subject,
    body: row.body,
    status: row.status,
    recipientCount: row.recipientCount,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  }
}

async function listCampaigns(userId, { page, limit, search, status }) {
  const searchPattern = `%${search}%`
  const values = [userId, status, searchPattern]
  const where = `user_id = $1
    AND ($2::text IS NULL OR status = $2)
    AND ($3 = '%%' OR name ILIKE $3)`
  const count = await pool.query(
    `SELECT count(*)::integer AS total
     FROM campaigns
     WHERE ${where}`,
    values,
  )
  const result = await pool.query(
    `SELECT ${campaignColumns()},
            (SELECT count(*)::integer
             FROM campaign_recipients
             WHERE campaign_recipients.campaign_id = campaigns.id)
              AS "recipientCount"
     FROM campaigns
     WHERE ${where}
     ORDER BY updated_at DESC, id DESC
     LIMIT $4 OFFSET $5`,
    [...values, limit, (page - 1) * limit],
  )

  return {
    campaigns: result.rows.map(campaignFromRow),
    pagination: {
      page,
      limit,
      total: count.rows[0].total,
      totalPages: Math.ceil(count.rows[0].total / limit),
    },
  }
}

async function getCampaign(userId, campaignId) {
  const result = await pool.query(
    `SELECT ${campaignColumns()},
            (SELECT count(*)::integer
             FROM campaign_recipients
             WHERE campaign_recipients.campaign_id = campaigns.id)
              AS "recipientCount"
     FROM campaigns
     WHERE id = $1 AND user_id = $2`,
    [campaignId, userId],
  )

  if (result.rowCount !== 1) {
    throw new CampaignError('Campaign not found.', 404)
  }

  return campaignFromRow(result.rows[0])
}

async function createCampaign(userId, input) {
  const result = await pool.query(
    `INSERT INTO campaigns (user_id, name, description, subject, body, status)
     VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING ${campaignColumns()}`,
    [
      userId,
      input.name,
      input.description,
      input.subject,
      input.body,
      input.status,
    ],
  )

  return campaignFromRow({ ...result.rows[0], recipientCount: 0 })
}

async function updateCampaign(userId, campaignId, input) {
  const result = await pool.query(
    `UPDATE campaigns
     SET name = $3,
         description = $4,
         subject = $5,
         body = $6,
         status = $7,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $1 AND user_id = $2
     RETURNING ${campaignColumns()},
               (SELECT count(*)::integer
                FROM campaign_recipients
                WHERE campaign_recipients.campaign_id = campaigns.id)
                AS "recipientCount"`,
    [
      campaignId,
      userId,
      input.name,
      input.description,
      input.subject,
      input.body,
      input.status,
    ],
  )

  if (result.rowCount !== 1) {
    throw new CampaignError('Campaign not found.', 404)
  }

  return campaignFromRow(result.rows[0])
}

async function deleteCampaign(userId, campaignId) {
  const result = await pool.query(
    'DELETE FROM campaigns WHERE id = $1 AND user_id = $2',
    [campaignId, userId],
  )

  if (result.rowCount !== 1) {
    throw new CampaignError('Campaign not found.', 404)
  }
}

module.exports = {
  CampaignError,
  createCampaign,
  deleteCampaign,
  getCampaign,
  listCampaigns,
  updateCampaign,
}
