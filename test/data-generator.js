const prisma = require('../srv/data/prisma')
const { seedExercises } = require('../srv/data/seed/exercises')
const { seedPlans } = require('../srv/data/seed/plans')
const users = require('./users.json')

const deleteEntities = () => prisma.$transaction([
  // Workouts first (references PlanExercise)
  prisma.workoutSet.deleteMany(),
  prisma.workout.deleteMany(),
  // Plans (PlanExercise references Exercise and TrainingPlan)
  prisma.planExercise.deleteMany(),
  prisma.userPlanFavorite.deleteMany(),
  prisma.trainingPlanTranslation.deleteMany(),
  prisma.trainingPlan.deleteMany(),
  // Exercises
  prisma.userExerciseFavorite.deleteMany(),
  prisma.userExerciseExecutionFeedback.deleteMany(),
  prisma.exerciseNote.deleteMany(),
  prisma.exerciseTranslation.deleteMany(),
  prisma.exercise.deleteMany(),
  prisma.userPhoto.deleteMany(),
  prisma.user.updateMany({ data: { photoUpdatedAt: null } }),
  // Users created by a login
  prisma.userSession.deleteMany(),
  prisma.userLogin.deleteMany(),
  prisma.user.deleteMany({ where: { id: { notIn: users.map(user => user.id) } } })
])

const upsertUsers = () => prisma.$transaction(
  users.map(user => prisma.user.upsert({ where: { id: user.id }, update: user, create: user }))
)

// The test users have fixed ids, new users have to get ids behind them
const advanceUserIds = () => prisma.$queryRaw`SELECT setval(${`"${env.db.schema}"."User_id_seq"`}::regclass, ${users.length})::int`

const resetTestData = async () => {
  await deleteEntities()
  await upsertUsers()
  await advanceUserIds()
  await seedExercises()
  await seedPlans()
}

module.exports = { resetTestData }
