const prisma = require('../data/prisma')
const { DEFAULT_DEV_USER } = require('../server/authentication/dev-auth')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { sendValidationError } = require('../server/api-errors')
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
  const devConfig = req.session.devUser || DEFAULT_DEV_USER
  return res.status(200).json(devConfig)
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

module.exports = {
  getUsers,
  getConfig,
  setConfig
}
