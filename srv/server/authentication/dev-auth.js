const prisma = require('../../data/prisma')
const LOG = new Logger('DEV-AUTH')

const USER_SELECT = { id: true, firstName: true, lastName: true, email: true, externalId: true, roles: true, locale: true }

// Only the tests pick a user per request; development always runs as the mock user, also behind a tunnel
const requestedUserId = (req) => {
  const header = process.env.NODE_ENV === 'test' ? req.get('x-dev-user-id') : undefined
  return Number(header ?? env.devUserId)
}

const registerDevAuth = (app) => {
  LOG.info('Registering dev auth middleware')

  app.use(async (req, _res, next) => {
    const userId = requestedUserId(req)
    if (!Number.isInteger(userId)) return next()

    try {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: USER_SELECT })
      if (user) req.user = user
      return next()
    } catch (e) {
      return next(e)
    }
  })
}

module.exports = registerDevAuth
