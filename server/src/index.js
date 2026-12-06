const { pool } = require('./config/database')
const app = require('./app')

const port = Number(process.env.PORT || 3000)

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer between 1 and 65535.')
}

const server = app.listen(port, () => {
  console.log(`ReachFlow API listening on http://localhost:${port}`)
})

let isShuttingDown = false

function shutdown(signal) {
  if (isShuttingDown) {
    return
  }

  isShuttingDown = true
  console.log(`Received ${signal}; closing the API server.`)

  server.close(async (error) => {
    if (error) {
      console.error('Failed to close the API server cleanly:', error.message)
      process.exitCode = 1
    }

    try {
      await pool.end()
    } catch (poolError) {
      console.error('Failed to close the PostgreSQL pool:', poolError.message)
      process.exitCode = 1
    }
  })
}

process.once('SIGINT', () => shutdown('SIGINT'))
process.once('SIGTERM', () => shutdown('SIGTERM'))
