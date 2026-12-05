const prisma = require('./prisma')
const fs = require('fs')
const path = require('path')
const { seedExercises } = require('./seed/exercises')
const { seedPlans } = require('./seed/plans')
const LOG = new Logger('DATA-GENERATOR')

// Helpers for loading JSON files
const loadDirectory = (dir) => {
  const files = fs.readdirSync(path.resolve(__dirname, `./${dir}`))
  return files.map(file => {
    const filePath = path.resolve(__dirname, `./${dir}/${file}`)
    if (!fs.statSync(filePath).isFile()) return undefined
    const data = fs.readFileSync(filePath)
    return {
      [file.split('.')[0]]: JSON.parse(data.toString())
    }
  }).filter(Boolean)
}

const mapFiles = (dir) => {
  return loadDirectory(dir).reduce((acc, file) => {
    const key = Object.keys(file)[0]
    acc[key] = file[key]
    return acc
  }, {})
}

// Database operations
const resetEntities = async () => {
  try {
    await prisma.$transaction([
      // Workouts first (references PlanExercise)
      prisma.workoutSet.deleteMany(),
      prisma.workout.deleteMany(),
      // Plans (PlanExercise references Exercise and TrainingPlan)
      prisma.planExerciseProgressSet.deleteMany(),
      prisma.planExerciseSet.deleteMany(),
      prisma.planExercise.deleteMany(),
      prisma.userPlanFavorite.deleteMany(),
      prisma.trainingPlanTranslation.deleteMany(),
      prisma.trainingPlan.deleteMany(),
      // Exercises
      prisma.userExerciseFavorite.deleteMany(),
      prisma.userExerciseExecutionFeedback.deleteMany(),
      prisma.exerciseNote.deleteMany(),
      prisma.exerciseNoteHistory.deleteMany(),
      prisma.exerciseImage.deleteMany(),
      prisma.exerciseVariantTranslation.deleteMany(),
      prisma.exerciseVariant.deleteMany(),
      prisma.exerciseTranslation.deleteMany(),
      prisma.exercise.deleteMany()
    ])
  } catch (e) {
    LOG.warn(`Reset failed, skipping: ${e.message}`)
  }
}

const upsertData = (data) => {
  return prisma.$transaction(
    Object.entries(data)
      .flatMap(([key, values]) =>
        values.map(value =>
          prisma[key].upsert({
            where: { id: value.id },
            update: value,
            create: value
          })
        )
      )
  )
}

class DataGenerator {
  constructor () {
    this.structuredata = mapFiles('structuredata')
  }

  async init () {
    await upsertData(this.structuredata)
    await seedExercises()
    await seedPlans()
  }

  async resetMockdata () {
    await resetEntities()
    await this.init()
  }

  async reset () {
    await resetEntities()
  }
}

module.exports = new DataGenerator()
