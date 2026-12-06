const fs = require('node:fs/promises')
const path = require('node:path')
const { isDatabaseConfigured, pool } = require('../config/database')

const migrationsDirectory = path.resolve(__dirname, '../../migrations')

async function runMigrations() {
  if (!isDatabaseConfigured()) {
    throw new Error('DATABASE_URL is required to run database migrations.')
  }

  const client = await pool.connect()

  try {
    await client.query('BEGIN')
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        name TEXT PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `)

    const migrationFiles = (await fs.readdir(migrationsDirectory))
      .filter((fileName) => /^\d+_[\w-]+\.sql$/.test(fileName))
      .sort()

    for (const fileName of migrationFiles) {
      const applied = await client.query(
        'SELECT 1 FROM schema_migrations WHERE name = $1',
        [fileName],
      )

      if (applied.rowCount > 0) {
        continue
      }

      const migration = await fs.readFile(
        path.join(migrationsDirectory, fileName),
        'utf8',
      )

      await client.query(migration)
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [
        fileName,
      ])
      console.log(`Applied migration: ${fileName}`)
    }

    await client.query('COMMIT')
  } catch (error) {
    try {
      await client.query('ROLLBACK')
    } catch (rollbackError) {
      console.error('Failed to roll back the migration transaction:', rollbackError)
    }

    throw error
  } finally {
    client.release()
  }
}

async function main() {
  try {
    await runMigrations()
    console.log('Database migrations are up to date.')
  } catch (error) {
    console.error('Database migration failed:', error)
    process.exitCode = 1
  } finally {
    await pool.end()
  }
}

main().catch((error) => {
  console.error('Unable to close the migration database pool:', error)
  process.exitCode = 1
})
