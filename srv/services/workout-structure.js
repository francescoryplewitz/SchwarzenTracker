const prisma = require('../data/prisma')
const LOG = new Logger('WORKOUT_STRUCTURE')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { WORKOUT_SET_LIMITS, WORKOUT_EXERCISE_LIMITS } = require('../constants/workout-options')
const { buildExerciseOrder } = require('./plans')
const {
  recordInclude,
  toWorkoutRecord,
  stepErrors,
  childStepErrors,
  hasDuplicates,
  hasErrors,
  allExercisesVisible,
  withExistingPlanExercises
} = require('./workouts')
const {
  sendValidationError,
  sendNotFoundError,
  sendConflictError
} = require('../server/api-errors')

// The structure of a workout changes without a status check, the device wins
const findOwnWorkout = async (res, id, userId) => {
  const workout = await prisma.workout.findFirst({ where: { id, userId }, include: recordInclude })
  if (workout) return workout

  LOG.info(`Workout ${id} not found for user ${userId}`)
  sendNotFoundError(res, 'Workout not found')
  return null
}

// Sends the answer for a child id that already exists and returns true, a resend into the same workout gets the stored workout
const answeredExistingChild = (res, existing, workout) => {
  if (!existing) return false

  if (existing.workoutId !== workout.id) {
    LOG.info(`Child id ${existing.id} of workout ${workout.id} already belongs to another workout`)
    sendConflictError(res, 'Workout set or exercise id already exists')
    return true
  }

  LOG.info(`Child ${existing.id} already created in workout ${workout.id}`)
  res.status(200).send(toWorkoutRecord(workout))
  return true
}

const addChildren = async (workout, sets, exercises) => prisma.workout.update({
  where: { id: workout.id },
  data: {
    sets: { create: await withExistingPlanExercises(sets, workout.planId) },
    exercises: { create: exercises }
  },
  include: recordInclude
})

const createWorkoutSet = async (req, res, next) => {
  const { id } = req.params
  const { id: setId, exerciseId } = req.body
  const errors = stepErrors(req.body, WORKOUT_SET_LIMITS)

  if (hasErrors(errors)) return sendValidationError(res, errors)

  try {
    const workout = await findOwnWorkout(res, id, req.user.id)
    if (!workout) return

    const existing = await prisma.workoutSet.findUnique({ where: { id: setId } })
    if (answeredExistingChild(res, existing, workout)) return

    if (!workout.exercises.some(workoutExercise => workoutExercise.exerciseId === exerciseId)) {
      LOG.info(`Exercise ${exerciseId} of the new set ${setId} is not in workout ${id}`)
      return sendValidationError(res, { exerciseId: FIELD_ERROR_CODES.INVALID_OPTION })
    }

    const stored = await addChildren(workout, [req.body], [])
    LOG.info(`Created set ${setId} in workout ${id}`)
    return res.status(201).send(toWorkoutRecord(stored))
  } catch (e) {
    return next(e)
  }
}

// Two sets of an exercise share a number when a create arrives before the delete the device numbered around
const bySetNumber = (a, b) => a.setNumber - b.setNumber || a.sortOrder - b.sortOrder || a.id.localeCompare(b.id)

// The remaining sets of the exercise are renumbered 1…n in their old order
const deleteWorkoutSet = async (req, res, next) => {
  const { id, setId } = req.params

  try {
    const workout = await findOwnWorkout(res, id, req.user.id)
    if (!workout) return

    const set = workout.sets.find(item => item.id === setId)
    if (!set) {
      LOG.info(`Set ${setId} not found in workout ${id}`)
      return sendNotFoundError(res, 'Workout set not found')
    }

    const remaining = workout.sets
      .filter(item => item.exerciseId === set.exerciseId && item.id !== setId)
      .sort(bySetNumber)
    if (remaining.length === 0) {
      LOG.info(`Set ${setId} is the last set of its exercise in workout ${id}`)
      return sendConflictError(res, 'Last set of the exercise cannot be deleted')
    }

    await prisma.$transaction([
      prisma.workoutSet.delete({ where: { id: setId } }),
      ...remaining.map((item, index) => prisma.workoutSet.update({ where: { id: item.id }, data: { setNumber: index + 1 } }))
    ])
    LOG.info(`Deleted set ${setId} of workout ${id} and renumbered ${remaining.length} sets`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

const workoutExerciseBodyErrors = ({ sets, ...workoutExercise }) => {
  const errors = {
    ...stepErrors(workoutExercise, WORKOUT_EXERCISE_LIMITS),
    ...childStepErrors(sets, WORKOUT_SET_LIMITS, 'sets')
  }
  if (sets.length === 0) errors.sets = FIELD_ERROR_CODES.REQUIRED
  if (hasDuplicates(sets.map(set => set.id))) errors.sets = FIELD_ERROR_CODES.DUPLICATE_VALUE
  if (sets.some(set => set.exerciseId !== workoutExercise.exerciseId)) errors.sets = FIELD_ERROR_CODES.INVALID_OPTION
  return errors
}

// An exercise is in the workout with a workout exercise or, in old workouts, with sets only
const hasExercise = (workout, exerciseId) => [...workout.exercises, ...workout.sets].some(child => child.exerciseId === exerciseId)

const createWorkoutExercise = async (req, res, next) => {
  const { id } = req.params
  const { sets, ...workoutExercise } = req.body
  const userId = req.user.id
  const errors = workoutExerciseBodyErrors(req.body)

  if (hasErrors(errors)) return sendValidationError(res, errors)

  try {
    const workout = await findOwnWorkout(res, id, userId)
    if (!workout) return

    const existing = await prisma.workoutExercise.findUnique({ where: { id: workoutExercise.id } })
    if (answeredExistingChild(res, existing, workout)) return

    if (!(await allExercisesVisible([workoutExercise], userId))) {
      LOG.info(`Exercise ${workoutExercise.exerciseId} for workout ${id} not visible for user ${userId}`)
      return sendValidationError(res, { exerciseId: FIELD_ERROR_CODES.INVALID_OPTION })
    }

    if (hasExercise(workout, workoutExercise.exerciseId)) {
      LOG.info(`Exercise ${workoutExercise.exerciseId} is already in workout ${id}`)
      return sendValidationError(res, { exerciseId: FIELD_ERROR_CODES.DUPLICATE_VALUE })
    }

    if (await prisma.workoutSet.count({ where: { id: { in: sets.map(set => set.id) } } }) > 0) {
      LOG.info(`Set ids of the new workout exercise ${workoutExercise.id} already exist`)
      return sendConflictError(res, 'Workout set id already exists')
    }

    const stored = await addChildren(workout, sets, [workoutExercise])
    LOG.info(`Created workout exercise ${workoutExercise.id} with ${sets.length} sets in workout ${id}`)
    return res.status(201).send(toWorkoutRecord(stored))
  } catch (e) {
    return next(e)
  }
}

const deleteWorkoutExercise = async (req, res, next) => {
  const { id, workoutExerciseId } = req.params

  try {
    const workout = await findOwnWorkout(res, id, req.user.id)
    if (!workout) return

    const workoutExercise = workout.exercises.find(item => item.id === workoutExerciseId)
    if (!workoutExercise) {
      LOG.info(`Workout exercise ${workoutExerciseId} not found in workout ${id}`)
      return sendNotFoundError(res, 'Workout exercise not found')
    }

    if (workout.exercises.length === 1) {
      LOG.info(`Workout exercise ${workoutExerciseId} is the last one of workout ${id}`)
      return sendConflictError(res, 'Last exercise of the workout cannot be deleted')
    }

    await prisma.$transaction([
      prisma.workoutSet.deleteMany({ where: { workoutId: id, exerciseId: workoutExercise.exerciseId } }),
      prisma.workoutExercise.delete({ where: { id: workoutExerciseId } })
    ])
    LOG.info(`Deleted workout exercise ${workoutExerciseId} with its sets from workout ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

// Listed workout exercises first, then the unlisted ones and the exercises without a workout exercise in their stored order.
// The stored order is the smallest sortOrder of the sets (the sets are loaded sorted), exercises without sets come last.
const orderedExerciseIds = (workout, requestedIds) => {
  const storedExerciseIds = [...new Set([...workout.sets, ...workout.exercises].map(child => child.exerciseId))]
  const position = (workoutExercise) => storedExerciseIds.indexOf(workoutExercise.exerciseId)
  const stored = workout.exercises.sort((a, b) => position(a) - position(b))
  const listed = buildExerciseOrder(stored.map(workoutExercise => workoutExercise.id), requestedIds)
    .map(id => stored.find(workoutExercise => workoutExercise.id === id).exerciseId)
  return [...listed, ...storedExerciseIds.filter(exerciseId => !listed.includes(exerciseId))]
}

// Rewrites sortOrder of all sets 0…N by (exercise order, setNumber)
const setWorkoutExerciseOrder = async (req, res, next) => {
  const { id } = req.params

  try {
    const workout = await findOwnWorkout(res, id, req.user.id)
    if (!workout) return

    const exerciseIds = orderedExerciseIds(workout, req.body.ids)
    const sets = workout.sets.sort((a, b) =>
      exerciseIds.indexOf(a.exerciseId) - exerciseIds.indexOf(b.exerciseId) || a.setNumber - b.setNumber
    )

    await prisma.$transaction(sets.map((set, sortOrder) =>
      prisma.workoutSet.update({ where: { id: set.id }, data: { sortOrder } })
    ))
    const stored = await prisma.workout.findUnique({ where: { id }, include: recordInclude })
    LOG.info(`Set order of ${exerciseIds.length} exercises and ${sets.length} sets in workout ${id}`)
    return res.status(200).send(toWorkoutRecord(stored))
  } catch (e) {
    return next(e)
  }
}

module.exports = {
  createWorkoutSet,
  deleteWorkoutSet,
  createWorkoutExercise,
  deleteWorkoutExercise,
  setWorkoutExerciseOrder
}
