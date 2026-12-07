const prisma = require('../../data/prisma')
const LOG = new Logger('DEV-AUTH')

const toRequestUser = (dbUser, roles) => {
  return {
    id: dbUser.id,
    firstName: dbUser.firstName,
    lastName: dbUser.lastName,
    email: dbUser.email,
    externalId: dbUser.externalId,
    roles,
    locale: dbUser.locale
  }
}

const registerDevAuth = (app) => {
  LOG.info('Registering dev auth middleware')

  app.use(async (req, _res, next) => {
    const devUser = req.session.devUser
    if (!devUser) return next()

    try {
      const dbUser = await prisma.user.findUnique({ where: { id: devUser.userId } })
      if (!dbUser) {
        LOG.warn(`Dev auth: User ${devUser.userId} not found in database`)
        return next()
      }

      req.user = toRequestUser(dbUser, devUser.roles)
      req.session.user = req.user
      LOG.debug(`Dev auth: User ${dbUser.id} with roles [${devUser.roles.join(', ')}]`)
      return next()
    } catch (e) {
      return next(e)
    }
  })
}

module.exports = registerDevAuth
