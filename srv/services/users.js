const prisma = require('../data/prisma')
const LOG = new Logger('USERS')
const { isSupportedLocale } = require('../common/locale')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { sendValidationError, sendNotFoundError } = require('../server/api-errors')

const getCurrentUser = async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } })
    if (!user) return sendNotFoundError(res, 'User not found')
    return res.status(200).send(user)
  } catch (e) {
    return next(e)
  }
}

const updateLocale = async (req, res, next) => {
  const userId = req.session.user.id
  const { locale } = req.body

  if (!isSupportedLocale(locale)) {
    LOG.info(`Unsupported locale ${locale} for user ${userId}`)
    return sendValidationError(res, { locale: FIELD_ERROR_CODES.INVALID_OPTION })
  }

  try {
    const existing = await prisma.user.findUnique({ where: { id: userId } })

    if (!existing) {
      LOG.info(`User ${userId} not found for locale update`)
      return sendNotFoundError(res, 'User not found')
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { locale }
    })

    req.session.user.locale = updated.locale
    LOG.info(`Updated locale for user ${userId} to ${updated.locale}`)
    return res.status(200).send(updated)
  } catch (e) {
    return next(e)
  }
}

module.exports = { getCurrentUser, updateLocale }
