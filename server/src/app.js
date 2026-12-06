const express = require('express')
const path = require('node:path')
const healthRoutes = require('./routes/healthRoutes')
const errorHandler = require('./middleware/errorHandler')
const notFound = require('./middleware/notFound')

const app = express()

app.disable('x-powered-by')
app.use('/api', healthRoutes)
app.use(express.static(path.resolve(__dirname, '../../client/dist')))
app.use(notFound)
app.use(errorHandler)

module.exports = app
