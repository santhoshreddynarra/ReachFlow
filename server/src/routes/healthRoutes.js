const express = require('express')
const { getHealth } = require('../controllers/healthController')
const { getDatabaseHealth } = require('../controllers/databaseHealthController')

const router = express.Router()

router.get('/health', getHealth)
router.get('/health/database', getDatabaseHealth)

module.exports = router
