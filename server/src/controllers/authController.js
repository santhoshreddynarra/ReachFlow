const {
  AUTH_COOKIE_NAME,
  getAuthCookieOptions,
  SESSION_TTL_SECONDS,
} = require('../config/auth')
const { getCookieValue } = require('../middleware/authenticate')
const { loginUser, registerUser, revokeToken } = require('../services/authService')

async function register(request, response, next) {
  try {
    const user = await registerUser(request.validatedAuthInput)
    return response.status(201).json({ user })
  } catch (error) {
    return next(error)
  }
}

async function login(request, response, next) {
  try {
    const { token, user } = await loginUser(request.validatedAuthInput)
    response.cookie(AUTH_COOKIE_NAME, token, {
      ...getAuthCookieOptions(),
      maxAge: SESSION_TTL_SECONDS * 1000,
    })
    return response.status(200).json({ user })
  } catch (error) {
    return next(error)
  }
}

async function logout(request, response, next) {
  const cookie = getCookieValue(request.headers.cookie, AUTH_COOKIE_NAME)

  try {
    await revokeToken(cookie)
  } catch (error) {
    response.clearCookie(AUTH_COOKIE_NAME, getAuthCookieOptions())
    return next(error)
  }

  response.clearCookie(AUTH_COOKIE_NAME, getAuthCookieOptions())
  return response.status(204).end()
}

function getCurrentUser(request, response) {
  return response.status(200).json({ user: request.authenticatedUser })
}

module.exports = { getCurrentUser, login, logout, register }
