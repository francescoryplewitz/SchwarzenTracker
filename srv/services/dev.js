const prisma = require('../data/prisma')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { sendValidationError } = require('../server/api-errors')
const { SESSION_COOKIE_NAME } = require('../constants/session')
const LOG = new Logger('DEV-SERVICE')

const getUsers = async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        roles: true
      },
      orderBy: { id: 'asc' }
    })
    return res.status(200).json(users)
  } catch (e) {
    return next(e)
  }
}

const getConfig = (req, res) => {
  return res.status(200).json(req.session.devUser ?? null)
}

const buildConfigFieldErrors = ({ userId, roles }) => {
  const fieldErrors = {}
  if (typeof userId !== 'number') fieldErrors.userId = FIELD_ERROR_CODES.INVALID_TYPE
  if (!Array.isArray(roles)) fieldErrors.roles = FIELD_ERROR_CODES.INVALID_TYPE
  return fieldErrors
}

const setConfig = (req, res) => {
  const fieldErrors = buildConfigFieldErrors(req.body)
  if (Object.keys(fieldErrors).length > 0) return sendValidationError(res, fieldErrors)

  const { userId, roles } = req.body
  req.session.devUser = { userId, roles }

  LOG.info(`Dev config updated: User ${userId} with roles [${roles.join(', ')}]`)
  return res.status(200).json(req.session.devUser)
}

const logout = (req, res, next) => {
  req.session.destroy((e) => {
    if (e) return next(e)
    res.clearCookie(SESSION_COOKIE_NAME, { path: '/' })
    return res.status(204).end()
  })
}

module.exports = {
  getUsers,
  getConfig,
  setConfig,
  logout
}
