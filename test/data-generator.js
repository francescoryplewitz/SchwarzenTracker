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
  prisma.exercise.deleteMany()
])

const upsertUsers = () => prisma.$transaction(
  users.map(user => prisma.user.upsert({ where: { id: user.id }, update: user, create: user }))
)

const resetTestData = async () => {
  await deleteEntities()
  await upsertUsers()
  await seedExercises()
  await seedPlans()
}

module.exports = { resetTestData }
