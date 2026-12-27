const prisma = require('../../data/prisma')
const { sha256 } = require('../../common/sha256')
const { oldestValidUse } = require('../../common/session-lifetime')
const { REQUEST_USER_SELECT } = require('./request-user')
const LOG = new Logger('BEARER-AUTH')

const DAY_MS = 24 * 60 * 60 * 1000

const findSession = (sessionKey) => {
  return prisma.userSession.findFirst({
    where: {
      keyHash: sha256(sessionKey),
      lastUsedAt: { gt: oldestValidUse() },
      user: { isActive: true }
    },
    select: { id: true, lastUsedAt: true, user: { select: REQUEST_USER_SELECT } }
  })
}

// updateMany, because the session may be signed out by a parallel request
const touchSession = async ({ id, lastUsedAt }) => {
  if (Date.now() - lastUsedAt < DAY_MS) return
  await prisma.userSession.updateMany({ where: { id }, data: { lastUsedAt: new Date() } })
}

const registerBearerAuth = (app) => {
  LOG.info('Registering bearer auth middleware')

  app.use(async (req, _res, next) => {
    const [, sessionKey] = req.get('authorization')?.match(/^Bearer (\S+)$/i) ?? []
    if (!sessionKey) return next()

    try {
      const session = await findSession(sessionKey)
      if (!session) return next()

      await touchSession(session)
      req.user = session.user
      req.sessionId = session.id
      return next()
    } catch (e) {
      return next(e)
    }
  })
}

module.exports = registerBearerAuth
