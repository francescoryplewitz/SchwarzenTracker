const rateLimit = require('express-rate-limit')
const { API_ERROR_CODES } = require('../constants/api-error-codes')
const { sendApiError } = require('./api-errors')
const LOG = new Logger('RATE-LIMIT')

const isProduction = process.env.NODE_ENV === 'production'

// No-op middleware for non-production environments
const noOpLimiter = (req, res, next) => next()

const createLimiter = (windowMs, max, message) => {
  if (!isProduction) {
    return noOpLimiter
  }

  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
      LOG.warn(`Rate limit exceeded for IP: ${req.ip}`)
      sendApiError(res, 429, API_ERROR_CODES.RATE_LIMITED, message)
    }
  })
}

// General API limiter: 100 requests per minute
const apiLimiter = createLimiter(60 * 1000, 100, 'Too many requests. Please try again later.')

// Sign-in: 10 attempts per minute, Apple and Google together
const loginLimiter = createLimiter(60 * 1000, 10, 'Too many login attempts. Please try again later.')

module.exports = {
  apiLimiter,
  loginLimiter
}
