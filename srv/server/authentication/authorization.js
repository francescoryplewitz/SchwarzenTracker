const { sendAuthenticationRequiredError, sendForbiddenError } = require('../api-errors')
const LOG = new Logger('AUTH')

const hasAllowedRole = (user, restriction) => {
  return user.roles.some(role => restriction.includes(role))
}

const authorize = (restriction) => {
  return (req, res, next) => {
    if (!req.user) return sendAuthenticationRequiredError(res)

    if (!hasAllowedRole(req.user, restriction)) {
      LOG.warn(`Access denied for user ${req.user.id} on ${req.method} ${req.originalUrl}`)
      return sendForbiddenError(res, 'Insufficient permissions')
    }
    next()
  }
}

module.exports = {
  authorize
}
