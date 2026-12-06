const { pool, isDatabaseConfigured } = require('../config/database')

async function getDatabaseHealth(_request, response) {
  if (!isDatabaseConfigured()) {
    return response.status(503).json({
      status: 'error',
      message: 'Database is not configured. Set DATABASE_URL.',
    })
  }

  try {
    await pool.query('SELECT 1')
  } catch (error) {
    console.error('PostgreSQL health check failed:', error.message)
    return response.status(503).json({
      status: 'error',
      message: 'Database is unavailable.',
    })
  }

  return response.status(200).json({
    status: 'ok',
    message: 'PostgreSQL connection is healthy.',
  })
}

module.exports = { getDatabaseHealth }
