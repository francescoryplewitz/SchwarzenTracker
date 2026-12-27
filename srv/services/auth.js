const { randomBytes } = require('crypto')
const prisma = require('../data/prisma')
const { sha256 } = require('../common/sha256')
const { oldestValidUse } = require('../common/session-lifetime')
const { LOGIN_PROVIDERS } = require('../constants/login-providers')
const { USER_ROLES } = require('../constants/user-roles')
const { verifyAppleToken, verifyGoogleToken, LoginUnavailableError } = require('../server/authentication/identity-token')
const { sendLoginFailedError, sendLoginUnavailableError } = require('../server/api-errors')
const LOG = new Logger('AUTH')

const UNIQUE_CONSTRAINT_ERROR = 'P2002'

const loginWhere = ({ provider, subject }) => ({ logins: { some: { provider, subject } } })

const verifiedEmail = ({ email, email_verified: isVerified }) => {
  return [true, 'true'].includes(isVerified) ? email : null
}

const createUser = ({ provider, subject, email, firstName, lastName, locale }) => {
  return prisma.user.create({
    data: { email, firstName, lastName, locale, roles: [USER_ROLES.USER], logins: { create: { provider, subject } } }
  })
}

const findOrCreateUser = async (identity) => {
  const user = await prisma.user.findFirst({ where: loginWhere(identity) })
  if (user) return user

  return createUser(identity).catch(e => {
    if (e.code !== UNIQUE_CONSTRAINT_ERROR) throw e
    // A parallel first login of the same account was faster
    return prisma.user.findFirstOrThrow({ where: loginWhere(identity) })
  })
}

const addMissingName = (user, identity) => {
  const firstName = user.firstName ?? identity.firstName
  const lastName = user.lastName ?? identity.lastName
  if (firstName === user.firstName && lastName === user.lastName) return user
  return prisma.user.update({ where: { id: user.id }, data: { firstName, lastName } })
}

const createSession = async (userId) => {
  await prisma.userSession.deleteMany({ where: { userId, lastUsedAt: { lte: oldestValidUse() } } })
  const sessionKey = randomBytes(32).toString('base64url')
  await prisma.userSession.create({ data: { userId, keyHash: sha256(sessionKey) } })
  return sessionKey
}

const signIn = async (res, identity) => {
  const account = await findOrCreateUser(identity)
  if (!account.isActive) {
    LOG.warn(`Login of inactive user ${account.id} refused`)
    return sendLoginFailedError(res)
  }

  const user = await addMissingName(account, identity)
  const sessionKey = await createSession(user.id)
  LOG.info(`User ${user.id} signed in with ${identity.provider}`)
  return res.status(200).send({ sessionKey, user })
}

const handleLoginError = (e, res, next) => {
  if (!(e instanceof LoginUnavailableError)) return next(e)
  LOG.error(e.message)
  return sendLoginUnavailableError(res)
}

const loginWithApple = async (req, res, next) => {
  const { idToken, nonce, firstName, lastName, locale } = req.body

  try {
    const claims = await verifyAppleToken(idToken, nonce)
    if (!claims) return sendLoginFailedError(res)

    return await signIn(res, {
      provider: LOGIN_PROVIDERS.APPLE,
      subject: claims.sub,
      email: verifiedEmail(claims),
      firstName: firstName || null,
      lastName: lastName || null,
      locale
    })
  } catch (e) {
    return handleLoginError(e, res, next)
  }
}

const loginWithGoogle = async (req, res, next) => {
  const { idToken, locale } = req.body

  try {
    const claims = await verifyGoogleToken(idToken)
    if (!claims) return sendLoginFailedError(res)

    return await signIn(res, {
      provider: LOGIN_PROVIDERS.GOOGLE,
      subject: claims.sub,
      email: verifiedEmail(claims),
      firstName: claims.given_name || null,
      lastName: claims.family_name || null,
      locale
    })
  } catch (e) {
    return handleLoginError(e, res, next)
  }
}

const logout = async (req, res, next) => {
  try {
    // The mock user has no session, and Prisma would ignore an undefined id and delete all sessions
    if (req.sessionId) await prisma.userSession.deleteMany({ where: { id: req.sessionId } })
    LOG.info(`User ${req.user.id} signed out`)
    return res.status(204).end()
  } catch (e) {
    return next(e)
  }
}

module.exports = { loginWithApple, loginWithGoogle, logout, handleLoginError }
