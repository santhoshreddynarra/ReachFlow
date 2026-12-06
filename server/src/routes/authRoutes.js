const express = require('express')
const rateLimit = require('express-rate-limit')
const { getCurrentUser, login, logout, register } = require('../controllers/authController')
const { authenticate } = require('../middleware/authenticate')
const {
  validateLogin,
  validateRegistration,
} = require('../middleware/validateAuthRequest')

const router = express.Router()

const authRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts. Try again later.' },
})

router.use(authRateLimit)
router.use((_request, response, next) => {
  response.set('Cache-Control', 'no-store')
  next()
})
router.post('/register', validateRegistration, register)
router.post('/login', validateLogin, login)
router.post('/logout', logout)
router.get('/me', authenticate, getCurrentUser)

module.exports = router
