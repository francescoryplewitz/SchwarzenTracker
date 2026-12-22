const prisma = require('../data/prisma')
const LOG = new Logger('PLANS')
const { getRequestLocale } = require('../common/locale')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { PLAN_EXERCISE_LIMITS, PLAN_EXERCISE_DEFAULTS } = require('../constants/plan-options')
const { visibleWhere } = require('./exercises')
const {
  sendValidationError,
  sendForbiddenError,
  sendNotFoundError,
  sendConflictError
} = require('../server/api-errors')

const STEP_FIELDS = { ...PLAN_EXERCISE_LIMITS, sortOrder: { step: 1 } }

const recordInclude = (req) => ({
  translations: {
    where: { locale: getRequestLocale(req) },
    select: { name: true, description: true }
  },
  favorites: {
    where: { userId: req.user.id },
    select: { userId: true }
  },
  exercises: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] }
})

const toPlanExerciseRecord = (planExercise) => ({
  id: planExercise.id,
  planId: planExercise.planId,
  exerciseId: planExercise.exerciseId,
  dayType: planExercise.dayType,
  sortOrder: planExercise.sortOrder,
  sets: planExercise.sets,
  minReps: planExercise.minReps,
  maxReps: planExercise.maxReps,
  targetWeight: planExercise.targetWeight,
  restSeconds: planExercise.restSeconds,
  warmupRestSeconds: planExercise.warmupRestSeconds,
  unilateral: planExercise.unilateral,
  notes: planExercise.notes,
  updatedAt: planExercise.updatedAt
})

// Only system plans have translations, own plans keep their stored name and description
const toPlanRecord = (plan) => {
  const translation = plan.translations[0] || plan
  return {
    id: plan.id,
    name: translation.name,
    description: translation.description,
    isSystem: plan.isSystem,
    createdById: plan.createdById,
    isFavorite: plan.favorites.length > 0,
    updatedAt: plan.updatedAt,
    exercises: plan.exercises.map(toPlanExerciseRecord)
  }
}

// Ranges and types are checked by the input validation, steps and min <= max against the stored values here
const planExerciseErrors = (fields, stored, prefix = '') => {
  const errors = {}
  for (const [key, { step }] of Object.entries(STEP_FIELDS)) {
    if (fields[key] != null && fields[key] % step !== 0) errors[`${prefix}${key}`] = FIELD_ERROR_CODES.OUT_OF_RANGE
  }
  const { minReps, maxReps } = { ...stored, ...fields }
  if (minReps > maxReps) errors[`${prefix}minReps`] = FIELD_ERROR_CODES.OUT_OF_RANGE
  return errors
}

const planBodyErrors = (exercises) => {
  const ids = exercises.map(planExercise => planExercise.id)
  const errors = exercises.reduce((all, planExercise, index) => ({
    ...all,
    ...planExerciseErrors(planExercise, PLAN_EXERCISE_DEFAULTS, `exercises[${index}].`)
  }), {})
  if (new Set(ids).size !== ids.length) errors.exercises = FIELD_ERROR_CODES.DUPLICATE_VALUE
  return errors
}

const hasErrors = (errors) => Object.keys(errors).length > 0

const countVisibleExercises = async (exerciseIds, userId) => {
  return prisma.exercise.count({ where: { id: { in: [...new Set(exerciseIds)] }, ...visibleWhere(userId) } })
}

const getPlanSnapshot = async (req, res, next) => {
  const userId = req.user.id

  try {
    const plans = await prisma.trainingPlan.findMany({
      where: visibleWhere(userId),
      include: recordInclude(req)
    })
    LOG.info(`Loaded plan snapshot with ${plans.length} plans for user ${userId}`)
    return res.status(200).send(plans.map(toPlanRecord))
  } catch (e) {
    return next(e)
  }
}

// Sends 409 and returns true when a plan exercise id of the body is already taken
const hasTakenPlanExerciseIds = async (res, exercises) => {
  const taken = await prisma.planExercise.count({ where: { id: { in: exercises.map(planExercise => planExercise.id) } } })
  if (taken === 0) return false
  LOG.info(`${taken} plan exercise ids of the new plan already exist`)
  sendConflictError(res, 'Plan exercise id already exists')
  return true
}

const createPlan = async (req, res, next) => {
  const { id, exercises = [] } = req.body
  const userId = req.user.id
  const errors = planBodyErrors(exercises)

  if (hasErrors(errors)) return sendValidationError(res, errors)

  try {
    const existing = await prisma.trainingPlan.findUnique({ where: { id }, include: recordInclude(req) })

    if (existing && existing.createdById !== userId) {
      LOG.info(`Plan id ${id} already belongs to another owner`)
      return sendConflictError(res, 'Plan id already exists')
    }

    if (existing) {
      LOG.info(`Plan ${id} already created by user ${userId}`)
      return res.status(200).send(toPlanRecord(existing))
    }

    const exerciseIds = exercises.map(planExercise => planExercise.exerciseId)
    if (await countVisibleExercises(exerciseIds, userId) !== new Set(exerciseIds).size) {
      LOG.info(`Plan ${id} references exercises not visible for user ${userId}`)
      return sendValidationError(res, { exercises: FIELD_ERROR_CODES.INVALID_OPTION })
    }

    if (await hasTakenPlanExerciseIds(res, exercises)) return

    const plan = await prisma.trainingPlan.create({
      data: {
        ...req.body,
        createdById: userId,
        isSystem: false,
        exercises: { create: exercises.map(planExercise => ({ ...PLAN_EXERCISE_DEFAULTS, ...planExercise })) }
      },
      include: recordInclude(req)
    })
    LOG.info(`Created plan ${id} with ${exercises.length} exercises by user ${userId}`)
    return res.status(201).send(toPlanRecord(plan))
  } catch (e) {
    return next(e)
  }
}

// Plans of other users are not visible (404), system plans are read only (403)
const findOwnPlan = async (req, res) => {
  const { id } = req.params
  const userId = req.user.id
  const plan = await prisma.trainingPlan.findFirst({ where: { id, ...visibleWhere(userId) }, select: { isSystem: true } })

  if (!plan) {
    LOG.info(`Plan ${id} not visible for user ${userId}`)
    sendNotFoundError(res, 'Plan not found')
    return null
  }

  if (plan.isSystem) {
    LOG.info(`User ${userId} tried to change system plan ${id}`)
    sendForbiddenError(res, 'System plans cannot be changed')
    return null
  }

  return plan
}

const updatePlan = async (req, res, next) => {
  const { id } = req.params

  try {
    if (!(await findOwnPlan(req, res))) return

    const plan = await prisma.trainingPlan.update({ where: { id }, data: req.body, include: recordInclude(req) })
    LOG.info(`Updated plan ${id}`)
    return res.status(200).send(toPlanRecord(plan))
  } catch (e) {
    return next(e)
  }
}

// Workouts of the plan keep their history, the database sets their planId to null
const deletePlan = async (req, res, next) => {
  const { id } = req.params

  try {
    if (!(await findOwnPlan(req, res))) return

    await prisma.trainingPlan.delete({ where: { id } })
    LOG.info(`Deleted plan ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

const setFavorite = async (req, res, next) => {
  const { id } = req.params
  const { isFavorite } = req.body
  const userId = req.user.id

  try {
    const visible = await prisma.trainingPlan.count({ where: { id, ...visibleWhere(userId) } })
    if (visible === 0) {
      LOG.info(`Plan ${id} not visible for user ${userId}`)
      return sendNotFoundError(res, 'Plan not found')
    }

    if (isFavorite) {
      await prisma.userPlanFavorite.upsert({
        where: { userId_planId: { userId, planId: id } },
        update: {},
        create: { userId, planId: id }
      })
    } else {
      await prisma.userPlanFavorite.deleteMany({ where: { userId, planId: id } })
    }

    LOG.info(`User ${userId} set favorite of plan ${id} to ${isFavorite}`)
    return res.status(200).send({ planId: id, isFavorite })
  } catch (e) {
    return next(e)
  }
}

// Listed ids of the plan come first, unknown ids are ignored, unlisted plan exercises keep their order behind them
const buildExerciseOrder = (storedIds, requestedIds) => {
  const listed = [...new Set(requestedIds)].filter(id => storedIds.includes(id))
  return [...listed, ...storedIds.filter(id => !listed.includes(id))]
}

const setExerciseOrder = async (req, res, next) => {
  const { id } = req.params

  try {
    if (!(await findOwnPlan(req, res))) return

    const stored = await prisma.planExercise.findMany({ where: { planId: id }, orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }], select: { id: true } })
    const ids = buildExerciseOrder(stored.map(planExercise => planExercise.id), req.body.ids)

    await prisma.$transaction(ids.map((planExerciseId, sortOrder) =>
      prisma.planExercise.update({ where: { id: planExerciseId }, data: { sortOrder } })
    ))
    LOG.info(`Set order of ${ids.length} exercises in plan ${id}`)
    return res.status(200).send({ planId: id, ids })
  } catch (e) {
    return next(e)
  }
}

const createPlanExercise = async (req, res, next) => {
  const { id } = req.params
  const { id: planExerciseId, exerciseId } = req.body
  const userId = req.user.id
  const errors = planExerciseErrors(req.body, PLAN_EXERCISE_DEFAULTS)

  if (hasErrors(errors)) return sendValidationError(res, errors)

  try {
    if (!(await findOwnPlan(req, res))) return

    const existing = await prisma.planExercise.findUnique({ where: { id: planExerciseId } })

    if (existing && existing.planId !== id) {
      LOG.info(`Plan exercise id ${planExerciseId} already belongs to another plan`)
      return sendConflictError(res, 'Plan exercise id already exists')
    }

    if (existing) {
      LOG.info(`Plan exercise ${planExerciseId} already created in plan ${id}`)
      return res.status(200).send(toPlanExerciseRecord(existing))
    }

    if (await countVisibleExercises([exerciseId], userId) === 0) {
      LOG.info(`Exercise ${exerciseId} not visible for user ${userId}`)
      return sendValidationError(res, { exerciseId: FIELD_ERROR_CODES.INVALID_OPTION })
    }

    const planExercise = await prisma.planExercise.create({ data: { ...PLAN_EXERCISE_DEFAULTS, ...req.body, planId: id } })
    LOG.info(`Added plan exercise ${planExerciseId} with exercise ${exerciseId} to plan ${id}`)
    return res.status(201).send(toPlanExerciseRecord(planExercise))
  } catch (e) {
    return next(e)
  }
}

const updatePlanExercise = async (req, res, next) => {
  const { id, planExerciseId } = req.params

  try {
    if (!(await findOwnPlan(req, res))) return

    const stored = await prisma.planExercise.findFirst({ where: { id: planExerciseId, planId: id } })
    if (!stored) {
      LOG.info(`Plan exercise ${planExerciseId} not found in plan ${id}`)
      return sendNotFoundError(res, 'Plan exercise not found')
    }

    const errors = planExerciseErrors(req.body, stored)
    if (hasErrors(errors)) return sendValidationError(res, errors)

    const planExercise = await prisma.planExercise.update({ where: { id: planExerciseId }, data: req.body })
    LOG.info(`Updated plan exercise ${planExerciseId} in plan ${id}`)
    return res.status(200).send(toPlanExerciseRecord(planExercise))
  } catch (e) {
    return next(e)
  }
}

// Workout sets keep exercise and values, the database sets their planExerciseId to null
const deletePlanExercise = async (req, res, next) => {
  const { id, planExerciseId } = req.params

  try {
    if (!(await findOwnPlan(req, res))) return

    const { count } = await prisma.planExercise.deleteMany({ where: { id: planExerciseId, planId: id } })
    if (count === 0) {
      LOG.info(`Plan exercise ${planExerciseId} not found in plan ${id}`)
      return sendNotFoundError(res, 'Plan exercise not found')
    }

    LOG.info(`Removed plan exercise ${planExerciseId} from plan ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

module.exports = {
  getPlanSnapshot,
  createPlan,
  updatePlan,
  deletePlan,
  setFavorite,
  buildExerciseOrder,
  setExerciseOrder,
  createPlanExercise,
  updatePlanExercise,
  deletePlanExercise
}
