const prisma = require('../prisma')
const LOG = new Logger('SEED-PLANS')

const systemPlans = [
  {
    name: 'Push',
    description: 'Push plan template.',
    translations: [
      {
        locale: 'de',
        name: 'Push',
        description: 'Push-Plan nach Vorgabe.'
      }
    ],
    exercises: [
      {
        catalogKey: 'barbell-incline-bench-press',
        sets: 3,
        minReps: 12,
        maxReps: 15,
        restSeconds: 180,
        targetWeight: 59
      },
      {
        catalogKey: 'pec-deck',
        sets: 2,
        minReps: 8,
        maxReps: 12,
        restSeconds: 120,
        targetWeight: 75
      },
      {
        catalogKey: 'hack-squat',
        sets: 2,
        minReps: 6,
        maxReps: 8,
        restSeconds: 180,
        targetWeight: 100
      },
      {
        catalogKey: 'leg-extension',
        sets: 2,
        minReps: 6,
        maxReps: 8,
        restSeconds: 120,
        targetWeight: 100
      },
      {
        catalogKey: 'cable-rope-pushdown',
        sets: 3,
        minReps: 6,
        maxReps: 8,
        restSeconds: 120,
        targetWeight: 35
      },
      {
        catalogKey: 'machine-lateral-raise',
        sets: 2,
        minReps: 12,
        maxReps: 15,
        restSeconds: 120,
        targetWeight: 25
      }
    ]
  },
  {
    name: 'Pull',
    description: 'Pull plan template.',
    translations: [
      {
        locale: 'de',
        name: 'Pull',
        description: 'Pull-Plan nach Vorgabe.'
      }
    ],
    exercises: [
      {
        catalogKey: 'wide-grip-lat-pulldown',
        sets: 2,
        minReps: 6,
        maxReps: 10,
        restSeconds: 180,
        targetWeight: 65
      },
      {
        catalogKey: 'seated-cable-row',
        sets: 2,
        minReps: 6,
        maxReps: 10,
        restSeconds: 120,
        targetWeight: 70
      },
      {
        catalogKey: 'wide-grip-seated-cable-row',
        sets: 1,
        minReps: 6,
        maxReps: 10,
        restSeconds: 180,
        targetWeight: 60
      },
      {
        catalogKey: 'machine-biceps-curl',
        sets: 3,
        minReps: 6,
        maxReps: 8,
        restSeconds: 180,
        targetWeight: 45
      },
      {
        catalogKey: 'machine-crunch',
        sets: 2,
        minReps: 8,
        maxReps: 10,
        restSeconds: 120,
        targetWeight: 59
      },
      {
        catalogKey: 'barbell-romanian-deadlift',
        sets: 2,
        minReps: 6,
        maxReps: 8,
        restSeconds: 180,
        targetWeight: 50
      },
      {
        catalogKey: 'lying-leg-curl',
        sets: 2,
        minReps: 6,
        maxReps: 8,
        restSeconds: 180,
        targetWeight: 45
      },
      {
        catalogKey: 'reverse-pec-deck',
        sets: 1,
        minReps: 6,
        maxReps: 8,
        restSeconds: 120,
        targetWeight: 41
      }
    ]
  }
]

const upsertPlanTranslations = async (planId, translations) => {
  await Promise.all(
    translations.map(translation =>
      prisma.trainingPlanTranslation.upsert({
        where: { trainingPlanId_locale: { trainingPlanId: planId, locale: translation.locale } },
        update: {
          name: translation.name,
          description: translation.description
        },
        create: {
          trainingPlanId: planId,
          locale: translation.locale,
          name: translation.name,
          description: translation.description
        }
      })
    )
  )
}

const updatePlan = async (existing, planData) => {
  const updated = await prisma.trainingPlan.update({
    where: { id: existing.id },
    data: {
      name: planData.name,
      description: planData.description
    }
  })
  await upsertPlanTranslations(existing.id, planData.translations)
  LOG.info(`Updated: ${updated.name}`)
}

const findPlanExercises = async (planData) => {
  const exerciseRecords = await Promise.all(
    planData.exercises.map(ex =>
      prisma.exercise.findUnique({ where: { catalogKey: ex.catalogKey } })
    )
  )

  return exerciseRecords
    .map((exercise, index) => ({ ...planData.exercises[index], exercise }))
    .filter(ex => ex.exercise)
}

const buildPlanExerciseData = (ex, index) => ({
  exerciseId: ex.exercise.id,
  sortOrder: index,
  sets: ex.sets,
  minReps: ex.minReps,
  maxReps: ex.maxReps,
  restSeconds: ex.restSeconds,
  targetWeight: ex.targetWeight
})

const createPlan = async (planData) => {
  const validExercises = await findPlanExercises(planData)

  if (validExercises.length === 0) {
    LOG.warn(`Skipped (no exercises found): ${planData.name}`)
    return
  }

  await prisma.trainingPlan.create({
    data: {
      name: planData.name,
      description: planData.description,
      isSystem: true,
      translations: { create: planData.translations },
      exercises: { create: validExercises.map(buildPlanExerciseData) }
    }
  })
  LOG.info(`Created: ${planData.name}`)
}

const seedPlan = async (planData) => {
  const existing = await prisma.trainingPlan.findFirst({
    where: { name: planData.name, isSystem: true }
  })
  if (existing) return updatePlan(existing, planData)
  return createPlan(planData)
}

async function seedPlans () {
  LOG.info('Seeding training plans...')
  for (const planData of systemPlans) {
    await seedPlan(planData)
  }
  LOG.info('Training plan seeding complete')
}

module.exports = { seedPlans, systemPlans }
