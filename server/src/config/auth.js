const authSecret = process.env.JWT_SECRET

if (typeof authSecret !== 'string' || Buffer.byteLength(authSecret, 'utf8') < 32) {
  throw new Error('JWT_SECRET must be set to a secret of at least 32 bytes.')
}

const SESSION_TTL_SECONDS = 15 * 60
const AUTH_COOKIE_NAME = 'reachflow_auth'

function getAuthCookieOptions() {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/api',
  }
}

module.exports = {
  AUTH_COOKIE_NAME,
  JWT_SECRET: authSecret,
  SESSION_TTL_SECONDS,
  getAuthCookieOptions,
}
