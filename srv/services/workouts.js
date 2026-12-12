const prisma = require('../data/prisma')
const LOG = new Logger('WORKOUTS')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { WORKOUT_SET_LIMITS, WORKOUT_LIMITS } = require('../constants/workout-options')
const { visibleWhere } = require('./exercises')
const {
  sendValidationError,
  sendNotFoundError,
  sendConflictError
} = require('../server/api-errors')

const DATE_FIELDS = ['startedAt', 'completedAt', 'pausedAt']

const recordInclude = { sets: { orderBy: [{ sortOrder: 'asc' }, { id: 'asc' }] } }

const toWorkoutSetRecord = (set) => ({
  id: set.id,
  workoutId: set.workoutId,
  planExerciseId: set.planExerciseId,
  exerciseId: set.exerciseId,
  setNumber: set.setNumber,
  sortOrder: set.sortOrder,
  weight: set.weight,
  reps: set.reps,
  targetWeight: set.targetWeight,
  targetMinReps: set.targetMinReps,
  targetMaxReps: set.targetMaxReps,
  restSeconds: set.restSeconds,
  completedAt: set.completedAt,
  updatedAt: set.updatedAt
})

const toWorkoutRecord = (workout) => ({
  id: workout.id,
  planId: workout.planId,
  planName: workout.planName,
  dayType: workout.dayType,
  status: workout.status,
  startedAt: workout.startedAt,
  completedAt: workout.completedAt,
  pausedAt: workout.pausedAt,
  totalPausedMs: workout.totalPausedMs,
  updatedAt: workout.updatedAt,
  sets: workout.sets.map(toWorkoutSetRecord)
})

// The device sends ISO timestamps, the database needs dates
const withDates = (fields) => Object.fromEntries(Object.entries(fields).map(([key, value]) =>
  [key, DATE_FIELDS.includes(key) && value !== null ? new Date(value) : value]
))

// Ranges and types are checked by the input validation, steps and min <= max here
const stepErrors = (fields, limits, prefix = '') => {
  const errors = {}
  for (const [key, { step }] of Object.entries(limits)) {
    if (fields[key] != null && fields[key] % step !== 0) errors[`${prefix}${key}`] = FIELD_ERROR_CODES.OUT_OF_RANGE
  }
  if (fields.targetMinReps > fields.targetMaxReps) errors[`${prefix}targetMinReps`] = FIELD_ERROR_CODES.OUT_OF_RANGE
  return errors
}

const workoutBodyErrors = (body) => {
  const ids = body.sets.map(set => set.id)
  const errors = body.sets.reduce((all, set, index) => ({
    ...all,
    ...stepErrors(set, WORKOUT_SET_LIMITS, `sets[${index}].`)
  }), stepErrors(body, WORKOUT_LIMITS))
  if (new Set(ids).size !== ids.length) errors.sets = FIELD_ERROR_CODES.DUPLICATE_VALUE
  return errors
}

const hasErrors = (errors) => Object.keys(errors).length > 0

const allExercisesVisible = async (sets, userId) => {
  const exerciseIds = new Set(sets.map(set => set.exerciseId))
  const visible = await prisma.exercise.count({ where: { id: { in: [...exerciseIds] }, ...visibleWhere(userId) } })
  return visible === exerciseIds.size
}

const findPlan = (planId) => {
  return prisma.trainingPlan.findUnique({ where: { id: planId }, select: { id: true, isSystem: true, createdById: true } })
}

// Device wins: a plan exercise that is no longer in the stored plan is saved as null (#27)
const withExistingPlanExercises = async (sets, planId) => {
  const planExercises = planId
    ? await prisma.planExercise.findMany({ where: { planId, id: { in: sets.map(set => set.planExerciseId).filter(Boolean) } }, select: { id: true } })
    : []
  const kept = new Set(planExercises.map(planExercise => planExercise.id))
  return sets.map(set => withDates({ ...set, planExerciseId: kept.has(set.planExerciseId) ? set.planExerciseId : null }))
}

const hasTakenSetIds = async (sets) => {
  return await prisma.workoutSet.count({ where: { id: { in: sets.map(set => set.id) } } }) > 0
}

const getWorkoutSnapshot = async (req, res, next) => {
  const userId = req.session.user.id

  try {
    const workouts = await prisma.workout.findMany({ where: { userId }, include: recordInclude, orderBy: { startedAt: 'desc' } })
    LOG.info(`Loaded workout snapshot with ${workouts.length} workouts for user ${userId}`)
    return res.status(200).send(workouts.map(toWorkoutRecord))
  } catch (e) {
    return next(e)
  }
}

// Sends the answer for an id that already exists and returns true, a resend of the owner gets the stored record
const answeredExistingWorkout = async (res, id, userId) => {
  const existing = await prisma.workout.findUnique({ where: { id }, include: recordInclude })
  if (!existing) return false

  if (existing.userId !== userId) {
    LOG.info(`Workout id ${id} already belongs to another user`)
    sendConflictError(res, 'Workout id already exists')
    return true
  }

  LOG.info(`Workout ${id} already created by user ${userId}`)
  res.status(200).send(toWorkoutRecord(existing))
  return true
}

// No server rule on a single running workout, offline creates may arrive late (#8)
const createWorkout = async (req, res, next) => {
  const { id, planId, sets } = req.body
  const userId = req.session.user.id
  const errors = workoutBodyErrors(req.body)

  if (hasErrors(errors)) return sendValidationError(res, errors)

  try {
    if (await answeredExistingWorkout(res, id, userId)) return

    if (!(await allExercisesVisible(sets, userId))) {
      LOG.info(`Workout ${id} references exercises not visible for user ${userId}`)
      return sendValidationError(res, { sets: FIELD_ERROR_CODES.INVALID_OPTION })
    }

    // Device wins: a deleted plan is saved as null, an existing plan must be visible (#27)
    const plan = planId ? await findPlan(planId) : null
    if (plan && !plan.isSystem && plan.createdById !== userId) {
      LOG.info(`Plan ${planId} of workout ${id} not visible for user ${userId}`)
      return sendValidationError(res, { planId: FIELD_ERROR_CODES.INVALID_OPTION })
    }

    if (await hasTakenSetIds(sets)) {
      LOG.info(`Set ids of the new workout ${id} already exist`)
      return sendConflictError(res, 'Workout set id already exists')
    }

    const storedPlanId = plan ? plan.id : null
    const workout = await prisma.workout.create({
      data: {
        ...withDates(req.body),
        planId: storedPlanId,
        userId,
        sets: { create: await withExistingPlanExercises(sets, storedPlanId) }
      },
      include: recordInclude
    })
    LOG.info(`Created workout ${id} with ${sets.length} sets for user ${userId}`)
    return res.status(201).send(toWorkoutRecord(workout))
  } catch (e) {
    return next(e)
  }
}

// Workouts of other users are not visible (404)
const ownWorkoutExists = async (res, id, userId) => {
  if (await prisma.workout.count({ where: { id, userId } }) > 0) return true
  LOG.info(`Workout ${id} not found for user ${userId}`)
  sendNotFoundError(res, 'Workout not found')
  return false
}

// No transition check, the device wins
const updateWorkout = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const errors = stepErrors(req.body, WORKOUT_LIMITS)

  if (hasErrors(errors)) return sendValidationError(res, errors)

  try {
    if (!(await ownWorkoutExists(res, id, userId))) return

    const workout = await prisma.workout.update({ where: { id }, data: withDates(req.body), include: recordInclude })
    LOG.info(`Updated workout ${id} with ${Object.keys(req.body).join(', ')}`)
    return res.status(200).send(toWorkoutRecord(workout))
  } catch (e) {
    return next(e)
  }
}

const deleteWorkout = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const { count } = await prisma.workout.deleteMany({ where: { id, userId } })
    if (count === 0) {
      LOG.info(`Workout ${id} not found for user ${userId}`)
      return sendNotFoundError(res, 'Workout not found')
    }

    LOG.info(`Deleted workout ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

const updateWorkoutSet = async (req, res, next) => {
  const { id, setId } = req.params
  const userId = req.session.user.id
  const errors = stepErrors(req.body, WORKOUT_SET_LIMITS)

  if (hasErrors(errors)) return sendValidationError(res, errors)

  try {
    const stored = await prisma.workoutSet.count({ where: { id: setId, workoutId: id, workout: { userId } } })
    if (stored === 0) {
      LOG.info(`Set ${setId} not found in workout ${id} of user ${userId}`)
      return sendNotFoundError(res, 'Workout set not found')
    }

    const set = await prisma.workoutSet.update({ where: { id: setId }, data: withDates(req.body) })
    LOG.info(`Updated set ${setId} of workout ${id} with ${Object.keys(req.body).join(', ')}`)
    return res.status(200).send(toWorkoutSetRecord(set))
  } catch (e) {
    return next(e)
  }
}

module.exports = {
  getWorkoutSnapshot,
  createWorkout,
  updateWorkout,
  deleteWorkout,
  updateWorkoutSet
}
