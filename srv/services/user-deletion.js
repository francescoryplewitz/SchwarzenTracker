const prisma = require('../data/prisma')
const { LOGIN_PROVIDERS } = require('../constants/login-providers')
const { verifyAppleToken } = require('../server/authentication/identity-token')
const { sendForbiddenError } = require('../server/api-errors')
const { handleLoginError } = require('./auth')
const { revokeAppleAccess } = require('./apple-revocation')
const LOG = new Logger('USER-DELETION')

// The token of an earlier login confirms no deletion; the tolerance covers a clock that differs from Apple's
const FRESH_LOGIN = { maxTokenAge: '5m', clockTolerance: '1m' }

const findAppleSubjects = async (userId) => {
  const logins = await prisma.userLogin.findMany({ where: { userId, provider: LOGIN_PROVIDERS.APPLE } })
  return logins.map(login => login.subject)
}

const verifyAppleConfirmation = async ({ idToken, nonce, authorizationCode }, subjects) => {
  if (!idToken || !nonce || !authorizationCode) return null
  const claims = await verifyAppleToken(idToken, nonce, FRESH_LOGIN)
  return subjects.includes(claims?.sub) ? claims : null
}

// Order matters: workouts reference exercises, plans reference exercises; everything else cascades
const deleteUserData = (userId) => prisma.$transaction([
  prisma.workout.deleteMany({ where: { userId } }),
  prisma.trainingPlan.deleteMany({ where: { createdById: userId, isSystem: false } }),
  prisma.exercise.deleteMany({ where: { createdById: userId, isSystem: false } }),
  prisma.user.delete({ where: { id: userId } })
])

const deleteCurrentUser = async (req, res, next) => {
  const userId = req.user.id
  // The mock user of development is shared and stays
  if (!req.sessionId) return sendForbiddenError(res, 'Login required')

  try {
    const appleSubjects = await findAppleSubjects(userId)
    const hasAppleLogin = appleSubjects.length > 0
    const claims = hasAppleLogin && await verifyAppleConfirmation(req.body, appleSubjects)
    if (hasAppleLogin && !claims) {
      LOG.warn(`Deletion of user ${userId} refused without a valid Apple login`)
      return sendForbiddenError(res, 'Apple login required')
    }

    await deleteUserData(userId)
    LOG.info(`User ${userId} deleted`)
    res.status(204).end()
    // After the answer: a slow Apple must not make a finished deletion look failed. It logs its own errors
    if (claims) await revokeAppleAccess(claims.aud, req.body.authorizationCode)
  } catch (e) {
    return handleLoginError(e, res, next)
  }
}

module.exports = { deleteCurrentUser }
