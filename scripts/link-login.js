// Moves the logins and sessions of a freshly created user to an existing user and deletes the new one.
// Usage: node scripts/link-login.js <newUserId> <existingUserId>
global.env = require('../srv/server/enviroment')
global.Logger = require('../srv/server/logger')

const prisma = require('../srv/data/prisma')
const LOG = new Logger('LINK-LOGIN')

const readUserIds = () => {
  const [newUserId, existingUserId] = process.argv.slice(2).map(Number)
  if (!Number.isInteger(newUserId) || !Number.isInteger(existingUserId) || newUserId === existingUserId) {
    throw new Error('Usage: node scripts/link-login.js <newUserId> <existingUserId>')
  }
  return { newUserId, existingUserId }
}

const countTrainingData = async (tx, userId) => {
  const counts = [
    await tx.workout.count({ where: { userId } }),
    await tx.trainingPlan.count({ where: { createdById: userId } }),
    await tx.exercise.count({ where: { createdById: userId } }),
    await tx.exerciseNote.count({ where: { userId } }),
    await tx.userExerciseExecutionFeedback.count({ where: { userId } }),
    await tx.userExerciseFavorite.count({ where: { userId } }),
    await tx.userPlanFavorite.count({ where: { userId } })
  ]
  return counts.reduce((sum, count) => sum + count)
}

const linkLogin = ({ newUserId, existingUserId }) => prisma.$transaction(async (tx) => {
  if (await countTrainingData(tx, newUserId)) throw new Error(`User ${newUserId} already has own data`)

  const owner = { where: { userId: newUserId }, data: { userId: existingUserId } }
  const { count } = await tx.userLogin.updateMany(owner)
  if (!count) throw new Error(`User ${newUserId} has no login`)
  await tx.userSession.updateMany(owner)
  await tx.user.delete({ where: { id: newUserId } })
  LOG.info(`Moved ${count} login(s) from user ${newUserId} to user ${existingUserId}`)
})

const run = async () => {
  try {
    await linkLogin(readUserIds())
  } catch (e) {
    LOG.alert(`Login not linked: ${e.message}`)
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}

run()
