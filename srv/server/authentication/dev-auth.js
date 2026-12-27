const prisma = require('../../data/prisma')
const { REQUEST_USER_SELECT } = require('./request-user')
const LOG = new Logger('DEV-AUTH')

// Only the tests pick a user per request; development always runs as the mock user, also behind a tunnel
const requestedUserId = (req) => {
  const header = process.env.NODE_ENV === 'test' ? req.get('x-dev-user-id') : undefined
  return Number(header ?? env.devUserId)
}

const registerDevAuth = (app) => {
  LOG.info('Registering dev auth middleware')

  app.use(async (req, _res, next) => {
    // A session key decides alone, so an invalid one never falls back to the mock user
    if (req.get('authorization') !== undefined) return next()

    const userId = requestedUserId(req)
    if (!Number.isInteger(userId)) return next()

    try {
      const user = await prisma.user.findUnique({ where: { id: userId }, select: REQUEST_USER_SELECT })
      if (user) req.user = user
      return next()
    } catch (e) {
      return next(e)
    }
  })
}

module.exports = registerDevAuth
