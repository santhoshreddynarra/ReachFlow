const path = require('node:path')
const dotenv = require('dotenv')
const { Pool } = require('pg')

dotenv.config({ path: path.resolve(__dirname, '../../../.env') })

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || undefined,
  connectionTimeoutMillis: 5000,
})

pool.on('error', (error) => {
  console.error('Unexpected PostgreSQL pool error:', error.message)
})

function isDatabaseConfigured() {
  return Boolean(process.env.DATABASE_URL?.trim())
}

module.exports = { pool, isDatabaseConfigured }
