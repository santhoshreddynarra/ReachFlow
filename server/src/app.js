const express = require('express')
const path = require('node:path')
const cors = require('cors')
const healthRoutes = require('./routes/healthRoutes')
const authRoutes = require('./routes/authRoutes')
const errorHandler = require('./middleware/errorHandler')
const notFound = require('./middleware/notFound')

const app = express()
const allowedOrigins = (
  process.env.CLIENT_ORIGIN || 'http://localhost:5173'
)
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

app.disable('x-powered-by')
app.use(cors({ origin: allowedOrigins, credentials: true }))
app.use(express.json({ limit: '16kb' }))
app.use('/api', healthRoutes)
app.use('/api/auth', authRoutes)
app.use(express.static(path.resolve(__dirname, '../../client/dist')))
app.use(notFound)
app.use(errorHandler)

module.exports = app
