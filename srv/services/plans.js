const prisma = require('../data/prisma')
const LOG = new Logger('PLANS')
const { getCopySuffix, getRequestLocale } = require('../common/locale')
const { sendForbiddenError, sendNotFoundError, sendValidationError } = require('../server/api-errors')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { MUSCLE_GROUPS } = require('../constants/exercise-options')
const PLAN_DAY_TYPES = ['BOTH', 'A', 'B']

const applyExerciseTranslations = (exercise) => {
  const translation = exercise.translations[0]
  if (exercise.isSystem && translation) {
    exercise.name = translation.name
    exercise.description = translation.description
  }
  delete exercise.translations
}

const applyPlanTranslations = (plan) => {
  const translation = plan.translations[0]
  if (plan.isSystem && translation) {
    plan.name = translation.name
    plan.description = translation.description
  }
  delete plan.translations
}

const buildPlanSetsData = (sets, minReps, maxReps, targetWeight) => {
  const planSets = []

  for (let i = 1; i <= sets; i += 1) {
    planSets.push({
      setNumber: i,
      targetWeight,
      targetMinReps: minReps,
      targetMaxReps: maxReps
    })
  }

  return planSets
}

const calculatePlanDuration = (exercises) => {
  if (!exercises || exercises.length === 0) return 0

  let totalDuration = 0

  exercises.forEach((exercise) => {
    // Pausen zwischen Sätzen (n-1 Pausen für n Sätze)
    if (exercise.sets > 1) {
      const restSeconds = exercise.restSeconds || 90
      totalDuration += (exercise.sets - 1) * restSeconds
    }
  })

  return totalDuration
}

// Sends the matching error and returns false when the user may not modify the plan
const canModifyPlan = (res, plan, userId) => {
  if (!plan) {
    sendNotFoundError(res, 'Plan not found')
    return false
  }
  if (plan.isSystem) {
    sendForbiddenError(res, 'System plans cannot be modified')
    return false
  }
  if (plan.createdById !== userId) {
    sendForbiddenError(res, 'You can only modify your own plans')
    return false
  }
  return true
}

const buildPlanWhere = (req, locale) => {
  const { search, onlyFavorites, onlyOwn, onlySystem, muscleGroups } = req.query
  const userId = req.session.user.id
  const where = {}

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { translations: { some: { locale, name: { contains: search, mode: 'insensitive' } } } }
    ]
  }
  if (onlySystem) {
    where.isSystem = true
  }
  if (onlyOwn) {
    where.createdById = userId
  }
  if (onlyFavorites) {
    where.favorites = { some: { userId } }
  }
  if (muscleGroups) {
    const groups = muscleGroups.split(',')
    where.exercises = {
      some: {
        exercise: {
          muscleGroups: { hasSome: groups }
        }
      }
    }
  }

  return where
}

const buildPlanQuery = (req) => {
  const { skip } = req.query
  const userId = req.session.user.id
  const locale = getRequestLocale(req)
  const where = buildPlanWhere(req, locale)

  return {
    where,
    orderBy: { name: 'asc' },
    take: 30,
    skip: isNaN(parseInt(skip)) || parseInt(skip) < 0 ? 0 : parseInt(skip),
    include: {
      translations: {
        where: { locale },
        select: { name: true, description: true }
      },
      exercises: {
        select: {
          id: true,
          sets: true,
          restSeconds: true
        },
        orderBy: { sortOrder: 'asc' }
      },
      favorites: { where: { userId }, select: { userId: true } }
    }
  }
}

const hasInvalidMuscleGroup = muscleGroups => muscleGroups.split(',').some(group => !MUSCLE_GROUPS.includes(group))

const getPlans = async (req, res, next) => {
  const { count, muscleGroups } = req.query
  if (muscleGroups && hasInvalidMuscleGroup(muscleGroups)) {
    return sendValidationError(res, { muscleGroups: FIELD_ERROR_CODES.INVALID_OPTION })
  }

  try {
    if (count) {
      const locale = getRequestLocale(req)
      const where = buildPlanWhere(req, locale)
      const total = await prisma.trainingPlan.count({ where })
      LOG.info(`Counted ${total} plans`)
      return res.status(200).send(`${total}`)
    }

    const query = buildPlanQuery(req)
    const plans = await prisma.trainingPlan.findMany(query)
    plans.forEach(applyPlanTranslations)

    const result = plans.map(p => ({
      ...p,
      isFavorite: p.favorites.length > 0,
      exerciseCount: p.exercises.length,
      estimatedDuration: calculatePlanDuration(p.exercises),
      favorites: undefined,
      exercises: undefined
    }))

    LOG.info(`Fetched ${result.length} plans`)
    return res.status(200).send(result)
  } catch (e) {
    return next(e)
  }
}

const getPlan = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const locale = getRequestLocale(req)

  try {
    const plan = await prisma.trainingPlan.findUnique({
      where: { id },
      include: {
        translations: {
          where: { locale },
          select: { name: true, description: true }
        },
        exercises: {
          orderBy: { sortOrder: 'asc' },
          include: {
            planSets: {
              orderBy: { setNumber: 'asc' }
            },
            exercise: {
              include: {
                translations: {
                  where: { locale },
                  select: { name: true, description: true }
                }
              }
            }
          }
        },
        favorites: { where: { userId }, select: { userId: true } }
      }
    })

    if (!plan) return sendNotFoundError(res, 'Plan not found')

    applyPlanTranslations(plan)
    plan.exercises.forEach(planExercise => applyExerciseTranslations(planExercise.exercise))

    const result = {
      ...plan,
      isFavorite: plan.favorites.length > 0
    }
    delete result.favorites

    LOG.info(`Fetched plan ${id}`)
    return res.status(200).send(result)
  } catch (e) {
    return next(e)
  }
}

const createPlan = async (req, res, next) => {
  const userId = req.session.user.id

  try {
    const plan = await prisma.trainingPlan.create({
      data: {
        name: req.body.name,
        description: req.body.description,
        createdById: userId,
        isSystem: false
      }
    })
    LOG.info(`Created plan ${plan.id} by user ${userId}`)
    return res.status(201).send(plan)
  } catch (e) {
    return next(e)
  }
}

const updatePlan = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const existing = await prisma.trainingPlan.findUnique({ where: { id } })

    if (!canModifyPlan(res, existing, userId)) return

    const updated = await prisma.trainingPlan.update({
      where: { id },
      data: {
        name: req.body.name,
        description: req.body.description
      }
    })
    LOG.info(`Updated plan ${id}`)
    return res.status(200).send(updated)
  } catch (e) {
    return next(e)
  }
}

const deletePlan = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const existing = await prisma.trainingPlan.findUnique({ where: { id } })

    if (!canModifyPlan(res, existing, userId)) return

    await prisma.trainingPlan.delete({ where: { id } })
    LOG.info(`Deleted plan ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

const copyPlan = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const locale = getRequestLocale(req)

  try {
    const original = await prisma.trainingPlan.findUnique({
      where: { id },
      include: {
        translations: {
          where: { locale },
          select: { name: true, description: true }
        },
        exercises: {
          include: {
            planSets: {
              orderBy: { setNumber: 'asc' }
            }
          }
        }
      }
    })

    if (!original) return sendNotFoundError(res, 'Plan not found')

    const translation = original.translations[0]
    const name = original.isSystem && translation ? translation.name : original.name
    const description = original.isSystem && translation ? translation.description : original.description

    const copy = await prisma.trainingPlan.create({
      data: {
        name: `${name} (${getCopySuffix(locale)})`,
        description,
        createdById: userId,
        isSystem: false,
        exercises: {
          create: original.exercises.map(e => ({
            exerciseId: e.exerciseId,
            sortOrder: e.sortOrder,
            sets: e.sets,
            minReps: e.minReps,
            maxReps: e.maxReps,
            targetWeight: e.targetWeight,
            restSeconds: e.restSeconds,
            notes: e.notes,
            dayType: e.dayType,
            planSets: {
              create: e.planSets.map(planSet => ({
                setNumber: planSet.setNumber,
                targetWeight: planSet.targetWeight,
                targetMinReps: planSet.targetMinReps,
                targetMaxReps: planSet.targetMaxReps
              }))
            }
          }))
        }
      },
      include: {
        exercises: {
          orderBy: { sortOrder: 'asc' },
          include: {
            exercise: {
              include: {
                translations: {
                  where: { locale },
                  select: { name: true, description: true }
                }
              }
            }
          }
        }
      }
    })

    copy.exercises.forEach(planExercise => applyExerciseTranslations(planExercise.exercise))
    LOG.info(`Copied plan ${id} to ${copy.id} by user ${userId}`)
    return res.status(201).send(copy)
  } catch (e) {
    return next(e)
  }
}

const addExercise = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const { exerciseId, sets, minReps, maxReps, targetWeight, restSeconds, notes, dayType } = req.body
  const locale = getRequestLocale(req)
  const selectedDayType = dayType || 'BOTH'

  if (!PLAN_DAY_TYPES.includes(selectedDayType)) {
    return sendValidationError(res, { dayType: FIELD_ERROR_CODES.INVALID_OPTION })
  }

  try {
    const plan = await prisma.trainingPlan.findUnique({ where: { id } })

    if (!canModifyPlan(res, plan, userId)) return

    const exercise = await prisma.exercise.findUnique({ where: { id: exerciseId }, select: { id: true } })
    if (!exercise) return sendValidationError(res, { exerciseId: FIELD_ERROR_CODES.INVALID_OPTION })

    const maxOrder = await prisma.planExercise.aggregate({
      where: { planId: id },
      _max: { sortOrder: true }
    })

    const planExercise = await prisma.planExercise.create({
      data: {
        planId: id,
        exerciseId,
        sortOrder: (maxOrder._max.sortOrder || 0) + 1,
        sets: sets || 3,
        minReps: minReps || 8,
        maxReps: maxReps || 12,
        targetWeight,
        restSeconds,
        notes,
        dayType: selectedDayType,
        planSets: {
          create: buildPlanSetsData(
            sets || 3,
            minReps || 8,
            maxReps || 12,
            targetWeight || null
          )
        }
      },
      include: {
        exercise: {
          include: {
            translations: {
              where: { locale },
              select: { name: true, description: true }
            }
          }
        }
      }
    })

    applyExerciseTranslations(planExercise.exercise)
    LOG.info(`Added exercise ${exerciseId} to plan ${id}`)
    return res.status(201).send(planExercise)
  } catch (e) {
    return next(e)
  }
}

const updatePlanExercise = async (req, res, next) => {
  const { id, exerciseId } = req.params
  const userId = req.session.user.id
  const { sets, minReps, maxReps, targetWeight, restSeconds, notes, dayType } = req.body
  const locale = getRequestLocale(req)

  if (dayType && !PLAN_DAY_TYPES.includes(dayType)) {
    return sendValidationError(res, { dayType: FIELD_ERROR_CODES.INVALID_OPTION })
  }

  try {
    const plan = await prisma.trainingPlan.findUnique({ where: { id } })

    if (!canModifyPlan(res, plan, userId)) return

    const planExercise = await prisma.planExercise.findFirst({
      where: { planId: id, exerciseId }
    })

    if (!planExercise) return sendNotFoundError(res, 'Plan exercise not found')

    const updated = await prisma.$transaction(async (tx) => {
      const updatedExercise = await tx.planExercise.update({
        where: { id: planExercise.id },
        data: { sets, minReps, maxReps, targetWeight, restSeconds, notes, dayType },
        include: {
          exercise: {
            include: {
              translations: {
                where: { locale },
                select: { name: true, description: true }
              }
            }
          }
        }
      })

      await tx.planExerciseSet.deleteMany({ where: { planExerciseId: planExercise.id } })
      await tx.planExerciseSet.createMany({
        data: buildPlanSetsData(sets, minReps, maxReps, targetWeight || null).map(planSet => ({
          ...planSet,
          planExerciseId: planExercise.id
        }))
      })

      return updatedExercise
    })

    applyExerciseTranslations(updated.exercise)
    LOG.info(`Updated exercise ${exerciseId} in plan ${id}`)
    return res.status(200).send(updated)
  } catch (e) {
    return next(e)
  }
}

const removeExercise = async (req, res, next) => {
  const { id, exerciseId } = req.params
  const userId = req.session.user.id

  try {
    const plan = await prisma.trainingPlan.findUnique({ where: { id } })

    if (!canModifyPlan(res, plan, userId)) return

    const planExercise = await prisma.planExercise.findFirst({
      where: { planId: id, exerciseId }
    })

    if (!planExercise) return sendNotFoundError(res, 'Plan exercise not found')

    await prisma.planExercise.delete({ where: { id: planExercise.id } })

    LOG.info(`Removed exercise ${exerciseId} from plan ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

const reorderExercises = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const { order } = req.body

  try {
    const plan = await prisma.trainingPlan.findUnique({ where: { id } })

    if (!canModifyPlan(res, plan, userId)) return

    await prisma.$transaction(
      order.map(item =>
        prisma.planExercise.updateMany({
          where: { id: item.id, planId: id },
          data: { sortOrder: item.sortOrder }
        })
      )
    )

    LOG.info(`Reordered exercises in plan ${id}`)
    return res.status(200).send({ success: true })
  } catch (e) {
    return next(e)
  }
}

const addFavorite = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const plan = await prisma.trainingPlan.findUnique({ where: { id } })

    if (!plan) return sendNotFoundError(res, 'Plan not found')

    await prisma.userPlanFavorite.upsert({
      where: { userId_planId: { userId, planId: id } },
      update: {},
      create: { userId, planId: id }
    })

    LOG.info(`User ${userId} favorited plan ${id}`)
    return res.status(201).send()
  } catch (e) {
    return next(e)
  }
}

const removeFavorite = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const { count } = await prisma.userPlanFavorite.deleteMany({
      where: { userId, planId: id }
    })

    if (count === 0) return sendNotFoundError(res, 'Favorite not found')

    LOG.info(`User ${userId} unfavorited plan ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

module.exports = {
  getPlans,
  getPlan,
  createPlan,
  updatePlan,
  deletePlan,
  copyPlan,
  addExercise,
  updatePlanExercise,
  removeExercise,
  reorderExercises,
  addFavorite,
  removeFavorite,
  buildPlanWhere,
  buildPlanQuery
}
