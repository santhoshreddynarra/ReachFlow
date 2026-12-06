const { pool } = require('../config/database')
const { CampaignError } = require('./campaignService')

async function addRecipients(userId, campaignId, leadIds, duplicateInputCount) {
  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    const campaign = await client.query(
      `SELECT id
       FROM campaigns
       WHERE id = $1 AND user_id = $2
       FOR UPDATE`,
      [campaignId, userId],
    )

    if (campaign.rowCount !== 1) {
      throw new CampaignError('Campaign not found.', 404)
    }

    const leads = await client.query(
      `SELECT id
       FROM leads
       WHERE user_id = $1 AND id = ANY($2::uuid[])
       FOR KEY SHARE`,
      [userId, leadIds],
    )

    if (leads.rowCount !== leadIds.length) {
      throw new CampaignError('One or more selected leads were not found.', 404)
    }

    const inserted = await client.query(
      `INSERT INTO campaign_recipients (campaign_id, lead_id)
       SELECT $1, selected.lead_id
       FROM unnest($2::uuid[]) AS selected(lead_id)
       ON CONFLICT (campaign_id, lead_id) DO NOTHING
       RETURNING id`,
      [campaignId, leadIds],
    )
    const count = await client.query(
      `SELECT count(*)::integer AS total
       FROM campaign_recipients
       WHERE campaign_id = $1`,
      [campaignId],
    )

    await client.query('COMMIT')
    return {
      added: inserted.rowCount,
      skipped: duplicateInputCount + leadIds.length - inserted.rowCount,
      recipientCount: count.rows[0].total,
    }
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      console.error('Failed to roll back campaign recipient changes:', rollbackError)
    }
    throw error
  } finally {
    client.release()
  }
}

async function listRecipients(userId, campaignId, { page, limit, search }) {
  const campaign = await pool.query(
    'SELECT 1 FROM campaigns WHERE id = $1 AND user_id = $2',
    [campaignId, userId],
  )

  if (campaign.rowCount !== 1) {
    throw new CampaignError('Campaign not found.', 404)
  }

  const searchPattern = `%${search}%`
  const values = [campaignId, userId, searchPattern]
  const where = `campaign_recipients.campaign_id = $1
    AND leads.user_id = $2
    AND ($3 = '%%'
      OR leads.first_name ILIKE $3
      OR leads.last_name ILIKE $3
      OR leads.name ILIKE $3
      OR leads.email ILIKE $3
      OR leads.company ILIKE $3)`
  const count = await pool.query(
    `SELECT count(*)::integer AS total
     FROM campaign_recipients
     INNER JOIN leads ON leads.id = campaign_recipients.lead_id
     WHERE ${where}`,
    values,
  )
  const result = await pool.query(
    `SELECT campaign_recipients.id AS "recipientId",
            leads.id AS "leadId",
            leads.first_name AS "firstName",
            leads.last_name AS "lastName",
            leads.name,
            leads.email,
            leads.company,
            leads.job_title AS "jobTitle",
            campaign_recipients.status,
            campaign_recipients.created_at AS "addedAt"
     FROM campaign_recipients
     INNER JOIN leads ON leads.id = campaign_recipients.lead_id
     WHERE ${where}
     ORDER BY campaign_recipients.created_at DESC, campaign_recipients.id DESC
     LIMIT $4 OFFSET $5`,
    [...values, limit, (page - 1) * limit],
  )

  return {
    recipients: result.rows,
    pagination: {
      page,
      limit,
      total: count.rows[0].total,
      totalPages: Math.ceil(count.rows[0].total / limit),
    },
  }
}

async function removeRecipient(userId, campaignId, recipientId) {
  const result = await pool.query(
    `DELETE FROM campaign_recipients
     USING campaigns
     WHERE campaign_recipients.id = $1
       AND campaign_recipients.campaign_id = $2
       AND campaigns.id = campaign_recipients.campaign_id
       AND campaigns.user_id = $3
     RETURNING campaign_recipients.id`,
    [recipientId, campaignId, userId],
  )

  if (result.rowCount !== 1) {
    throw new CampaignError('Campaign recipient not found.', 404)
  }
}

module.exports = { addRecipients, listRecipients, removeRecipient }
