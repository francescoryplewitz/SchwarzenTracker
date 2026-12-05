const prisma = require('../data/prisma')
const LOG = new Logger('WORKOUTS')
const { getRequestLocale } = require('../common/locale')
const {
  sendInvalidRequestError,
  sendValidationError,
  sendForbiddenError,
  sendNotFoundError,
  sendConflictError
} = require('../server/api-errors')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const PLAN_DAY_TYPES = ['BOTH', 'A', 'B']
const WORKOUT_DAY_TYPES = ['A', 'B']
const EXERCISE_EXECUTION_FEEDBACKS = ['POSITIVE', 'NEGATIVE']
const ACTIVE_WORKOUT_STATUSES = ['IN_PROGRESS', 'PAUSED']
const ACTION_ALLOWED_STATUSES = {
  pause: ['IN_PROGRESS'],
  resume: ['PAUSED'],
  complete: ACTIVE_WORKOUT_STATUSES,
  abandon: ACTIVE_WORKOUT_STATUSES
}

const buildExerciseInclude = (locale, userId) => ({
  translations: {
    where: { locale },
    select: { name: true, description: true }
  },
  exerciseNotes: {
    where: { userId },
    select: { note: true, updatedAt: true }
  }
})

const applyExerciseTranslations = (exercise, feedbackMap) => {
  const translation = exercise.translations[0]
  if (exercise.isSystem && translation) {
    exercise.name = translation.name
    exercise.description = translation.description
  }
  delete exercise.translations

  const latestNote = exercise.exerciseNotes[0]
  exercise.userNote = latestNote?.note || null
  exercise.userNoteCreatedAt = latestNote?.updatedAt || null
  exercise.lastExecutionFeedback = feedbackMap[exercise.id] || null
  delete exercise.exerciseNotes
}

const applyWorkoutTranslations = (workout, feedbackMap) => {
  for (const set of workout.sets) {
    applyExerciseTranslations(set.planExercise.exercise, feedbackMap)
  }
}

const buildPreviousMaxes = (sets) => {
  const maxes = new Map()

  for (const set of sets) {
    if (!maxes.has(set.planExerciseId)) {
      maxes.set(set.planExerciseId, { maxWeight: null, maxReps: null })
    }
    const entry = maxes.get(set.planExerciseId)
    if (set.weight !== null && (entry.maxWeight === null || set.weight > entry.maxWeight)) {
      entry.maxWeight = set.weight
    }
    if (set.reps !== null && (entry.maxReps === null || set.reps > entry.maxReps)) {
      entry.maxReps = set.reps
    }
  }

  return maxes
}

const buildCurrentMaxes = (sets) => {
  const maxes = new Map()

  for (const set of sets) {
    if (!set.completedAt) continue
    if (!maxes.has(set.planExerciseId)) {
      maxes.set(set.planExerciseId, {
        maxWeight: null,
        maxReps: null,
        exerciseId: set.planExercise.exercise.id,
        exerciseName: set.planExercise.exercise.name
      })
    }
    const entry = maxes.get(set.planExerciseId)
    if (set.weight !== null && (entry.maxWeight === null || set.weight > entry.maxWeight)) {
      entry.maxWeight = set.weight
    }
    if (set.reps !== null && (entry.maxReps === null || set.reps > entry.maxReps)) {
      entry.maxReps = set.reps
    }
  }

  return maxes
}

const buildPersonalRecords = (currentSets, previousSets) => {
  const previousMaxes = buildPreviousMaxes(previousSets)
  const currentMaxes = buildCurrentMaxes(currentSets)
  const records = []

  for (const [planExerciseId, current] of currentMaxes.entries()) {
    const previous = previousMaxes.get(planExerciseId)
    if (!previous) continue

    const weightDelta = current.maxWeight !== null && previous.maxWeight !== null
      ? current.maxWeight - previous.maxWeight
      : null
    const repsDelta = current.maxReps !== null && previous.maxReps !== null
      ? current.maxReps - previous.maxReps
      : null

    if (weightDelta > 0) {
      records.push({
        planExerciseId,
        exerciseId: current.exerciseId,
        exerciseName: current.exerciseName,
        type: 'WEIGHT',
        delta: weightDelta,
        currentValue: current.maxWeight,
        previousValue: previous.maxWeight
      })
      continue
    }

    if (repsDelta > 0) {
      records.push({
        planExerciseId,
        exerciseId: current.exerciseId,
        exerciseName: current.exerciseName,
        type: 'REPS',
        delta: repsDelta,
        currentValue: current.maxReps,
        previousValue: previous.maxReps
      })
    }
  }

  return records
}

const getPersonalRecords = async (db, workout) => {
  if (workout.status !== 'COMPLETED') return []

  const previousWorkout = await db.workout.findFirst({
    where: {
      userId: workout.userId,
      planId: workout.planId,
      status: 'COMPLETED',
      completedAt: { not: null, lt: workout.completedAt },
      id: { not: workout.id }
    },
    orderBy: { completedAt: 'desc' }
  })

  if (!previousWorkout) return []

  const previousSets = await db.workoutSet.findMany({
    where: {
      workoutId: previousWorkout.id,
      completedAt: { not: null }
    },
    select: {
      planExerciseId: true,
      weight: true,
      reps: true
    }
  })

  return buildPersonalRecords(workout.sets, previousSets)
}

const collectWorkoutExerciseIds = (workout) => {
  const exerciseIds = []
  const seenExerciseIds = new Set()

  for (const set of workout.sets) {
    const exerciseId = set.planExercise.exercise.id
    if (seenExerciseIds.has(exerciseId)) continue
    seenExerciseIds.add(exerciseId)
    exerciseIds.push(exerciseId)
  }

  return exerciseIds
}

const getExerciseExecutionFeedbackMap = async (userId, exerciseIds) => {
  if (exerciseIds.length === 0) {
    return {}
  }

  const feedbackEntries = await prisma.userExerciseExecutionFeedback.findMany({
    where: {
      userId,
      exerciseId: { in: exerciseIds }
    },
    select: {
      exerciseId: true,
      feedback: true
    }
  })

  const feedbackMap = {}
  for (const entry of feedbackEntries) {
    feedbackMap[entry.exerciseId] = entry.feedback
  }

  return feedbackMap
}

const buildWorkoutWhere = (req) => {
  const { status } = req.query
  const userId = req.session.user.id
  const where = { userId }

  if (status) {
    where.status = status
  }

  return where
}

const buildWorkoutQuery = (req) => {
  const { skip } = req.query
  const where = buildWorkoutWhere(req)

  return {
    where,
    orderBy: { startedAt: 'desc' },
    take: 30,
    skip: isNaN(parseInt(skip)) || parseInt(skip) < 0 ? 0 : parseInt(skip),
    include: {
      sets: {
        select: { id: true, completedAt: true }
      }
    }
  }
}

const calculateDuration = (workout) => {
  const start = new Date(workout.startedAt).getTime()
  const end = workout.completedAt
    ? new Date(workout.completedAt).getTime()
    : Date.now()
  const paused = workout.totalPausedMs || 0

  if (workout.pausedAt) {
    const pauseStart = new Date(workout.pausedAt).getTime()
    return end - start - paused - (Date.now() - pauseStart)
  }

  return end - start - paused
}

const hasDaySpecificExercises = (planExercises) => {
  for (const exercise of planExercises) {
    if (exercise.dayType && exercise.dayType !== 'BOTH') {
      return true
    }
  }
  return false
}

const getSuggestedDayType = (lastCompletedWorkout) => {
  if (!lastCompletedWorkout) return 'A'
  return lastCompletedWorkout.dayType === 'A' ? 'B' : 'A'
}

const isPlanExerciseEnabledForDay = (planExercise, dayType) => {
  if (planExercise.dayType === 'BOTH') return true
  return planExercise.dayType === dayType
}

const buildWorkoutSetsInclude = (locale, userId) => ({
  sets: {
    orderBy: { sortOrder: 'asc' },
    include: {
      planExercise: {
        include: {
          exercise: {
            include: buildExerciseInclude(locale, userId)
          }
        }
      }
    }
  }
})

const buildPlanExerciseInclude = (locale, userId) => ({
  include: {
    exercise: {
      include: buildExerciseInclude(locale, userId)
    }
  }
})

const sendWorkoutAccessError = (res, workout, id, userId, verb) => {
  if (!workout) {
    LOG.info(`Workout ${id} not found`)
    return sendNotFoundError(res, 'Workout not found')
  }

  if (workout.userId !== userId) {
    LOG.info(`User ${userId} not authorized to ${verb} workout ${id}`)
    return sendForbiddenError(res, `You can only ${verb} your own workouts`)
  }

  return null
}

const sendPlanAccessError = (res, plan, planId, userId) => {
  if (!plan) {
    LOG.info(`Plan ${planId} not found`)
    return sendNotFoundError(res, 'Training plan not found')
  }

  if (plan.createdById !== userId && !plan.isSystem) {
    LOG.info(`User ${userId} not authorized to use plan ${planId}`)
    return sendForbiddenError(res, 'You can only use your own plans or system plans')
  }

  return null
}

const mapWorkoutListEntry = (w) => ({
  id: w.id,
  planId: w.planId,
  planName: w.planName,
  dayType: w.dayType,
  status: w.status,
  startedAt: w.startedAt,
  completedAt: w.completedAt,
  duration: calculateDuration(w),
  setsCompleted: w.sets.filter(s => s.completedAt).length,
  totalSets: w.sets.length
})

const getWorkouts = async (req, res, next) => {
  const { count } = req.query

  try {
    if (count) {
      const where = buildWorkoutWhere(req)
      const total = await prisma.workout.count({ where })
      LOG.info(`Counted ${total} workouts`)
      return res.status(200).send(`${total}`)
    }

    const query = buildWorkoutQuery(req)
    const workouts = await prisma.workout.findMany(query)
    const result = workouts.map(mapWorkoutListEntry)

    LOG.info(`Fetched ${result.length} workouts`)
    return res.status(200).send(result)
  } catch (e) {
    return next(e)
  }
}

const getActiveWorkout = async (req, res, next) => {
  const userId = req.session.user.id
  const locale = getRequestLocale(req)

  try {
    const workout = await prisma.workout.findFirst({
      where: {
        userId,
        status: { in: ACTIVE_WORKOUT_STATUSES }
      },
      include: buildWorkoutSetsInclude(locale, userId)
    })

    if (!workout) {
      LOG.info(`No active workout for user ${userId}`)
      return res.status(200).send(null)
    }

    const feedbackMap = await getExerciseExecutionFeedbackMap(userId, collectWorkoutExerciseIds(workout))
    applyWorkoutTranslations(workout, feedbackMap)
    LOG.info(`Found active workout ${workout.id}`)
    return res.status(200).send(workout)
  } catch (e) {
    return next(e)
  }
}

const findLastCompletedWorkout = (userId, planId) => {
  return prisma.workout.findFirst({
    where: {
      userId,
      planId,
      status: 'COMPLETED'
    },
    orderBy: { completedAt: 'desc' },
    select: {
      id: true,
      dayType: true,
      completedAt: true
    }
  })
}

const getWorkoutStartOptions = async (req, res, next) => {
  const userId = req.session.user.id
  const { planId } = req.query

  try {
    const plan = await prisma.trainingPlan.findUnique({
      where: { id: planId },
      include: {
        exercises: {
          select: {
            id: true,
            dayType: true
          }
        }
      }
    })

    const planAccessError = sendPlanAccessError(res, plan, planId, userId)
    if (planAccessError) return planAccessError

    const splitDaysEnabled = hasDaySpecificExercises(plan.exercises)
    if (!splitDaysEnabled) {
      return res.status(200).send({
        splitDaysEnabled: false,
        lastCompletedWorkout: null,
        suggestedDayType: 'A'
      })
    }

    const lastCompletedWorkout = await findLastCompletedWorkout(userId, planId)

    return res.status(200).send({
      splitDaysEnabled: true,
      lastCompletedWorkout,
      suggestedDayType: getSuggestedDayType(lastCompletedWorkout)
    })
  } catch (e) {
    return next(e)
  }
}

const getWorkout = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const locale = getRequestLocale(req)

  try {
    const workout = await prisma.workout.findUnique({
      where: { id },
      include: buildWorkoutSetsInclude(locale, userId)
    })

    const accessError = sendWorkoutAccessError(res, workout, id, userId, 'view')
    if (accessError) return accessError

    const feedbackMap = await getExerciseExecutionFeedbackMap(userId, collectWorkoutExerciseIds(workout))
    applyWorkoutTranslations(workout, feedbackMap)
    workout.personalRecords = await getPersonalRecords(prisma, workout)
    LOG.info(`Fetched workout ${id}`)
    return res.status(200).send(workout)
  } catch (e) {
    return next(e)
  }
}

const findPlanForWorkout = (planId, userId, locale) => {
  return prisma.trainingPlan.findUnique({
    where: { id: planId },
    include: {
      translations: {
        where: { locale },
        select: { name: true, description: true }
      },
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
          },
          planSets: {
            orderBy: { setNumber: 'asc' }
          },
          progressSets: {
            where: { userId },
            orderBy: { setNumber: 'asc' }
          }
        }
      }
    }
  })
}

const sendDayTypeError = (res, plan, dayType, splitDaysEnabled) => {
  if (dayType && !WORKOUT_DAY_TYPES.includes(dayType)) {
    return sendValidationError(res, { dayType: FIELD_ERROR_CODES.INVALID_OPTION })
  }

  if (plan.exercises.some(planExercise => !PLAN_DAY_TYPES.includes(planExercise.dayType))) {
    return sendInvalidRequestError(res, 'Plan has an invalid day type configuration')
  }

  if (splitDaysEnabled && !dayType) {
    return sendValidationError(res, { dayType: FIELD_ERROR_CODES.REQUIRED })
  }

  return null
}

const buildProgressMap = (progressSets) => {
  const progressMap = {}
  for (const progressSet of progressSets) {
    progressMap[progressSet.setNumber] = progressSet
  }
  return progressMap
}

const buildWorkoutSetsData = (activeExercises) => {
  const setsData = []
  let sortOrder = 0

  for (const planExercise of activeExercises) {
    const progressMap = buildProgressMap(planExercise.progressSets)

    for (const planSet of planExercise.planSets) {
      const progressSet = progressMap[planSet.setNumber]
      setsData.push({
        planExerciseId: planExercise.id,
        setNumber: planSet.setNumber,
        targetWeight: planSet.targetWeight,
        targetMinReps: planSet.targetMinReps,
        targetMaxReps: planSet.targetMaxReps,
        weight: progressSet ? progressSet.weight : null,
        reps: progressSet ? progressSet.reps : null,
        restSeconds: planExercise.restSeconds || planExercise.exercise.recommendedRestSeconds || 90,
        sortOrder: sortOrder++
      })
    }
  }

  return setsData
}

const getWorkoutPlanName = (plan) => {
  const planTranslation = plan.translations[0]
  return plan.isSystem && planTranslation ? planTranslation.name : plan.name
}

const createWorkout = async (req, res, next) => {
  const userId = req.session.user.id
  const { planId, dayType } = req.body
  const locale = getRequestLocale(req)

  try {
    const activeWorkout = await prisma.workout.findFirst({
      where: {
        userId,
        status: { in: ACTIVE_WORKOUT_STATUSES }
      }
    })

    if (activeWorkout) {
      LOG.info(`User ${userId} already has active workout ${activeWorkout.id}`)
      return sendInvalidRequestError(res, 'An active workout already exists')
    }

    const plan = await findPlanForWorkout(planId, userId, locale)

    const planAccessError = sendPlanAccessError(res, plan, planId, userId)
    if (planAccessError) return planAccessError

    const splitDaysEnabled = hasDaySpecificExercises(plan.exercises)
    const dayTypeError = sendDayTypeError(res, plan, dayType, splitDaysEnabled)
    if (dayTypeError) return dayTypeError

    const selectedDayType = splitDaysEnabled ? dayType : null
    const activeExercises = splitDaysEnabled
      ? plan.exercises.filter(planExercise => isPlanExerciseEnabledForDay(planExercise, selectedDayType))
      : plan.exercises

    if (activeExercises.length === 0) {
      return sendInvalidRequestError(res, 'Plan has no exercises for the selected day')
    }

    const workout = await prisma.workout.create({
      data: {
        planId,
        userId,
        planName: getWorkoutPlanName(plan),
        dayType: selectedDayType,
        status: 'IN_PROGRESS',
        sets: {
          create: buildWorkoutSetsData(activeExercises)
        }
      },
      include: buildWorkoutSetsInclude(locale, userId)
    })

    const feedbackMap = await getExerciseExecutionFeedbackMap(userId, collectWorkoutExerciseIds(workout))
    applyWorkoutTranslations(workout, feedbackMap)
    LOG.info(`Created workout ${workout.id} for user ${userId} from plan ${planId}`)
    return res.status(201).send(workout)
  } catch (e) {
    return next(e)
  }
}

const getRunningPauseMs = (workout) => {
  return workout.pausedAt ? Date.now() - new Date(workout.pausedAt).getTime() : 0
}

const buildFinishedWorkoutData = (workout, status) => ({
  status,
  completedAt: new Date(),
  pausedAt: null,
  totalPausedMs: workout.totalPausedMs + getRunningPauseMs(workout)
})

const STATUS_UPDATE_BUILDERS = {
  pause: () => ({
    status: 'PAUSED',
    pausedAt: new Date()
  }),
  resume: (workout) => ({
    status: 'IN_PROGRESS',
    pausedAt: null,
    totalPausedMs: workout.totalPausedMs + (Date.now() - new Date(workout.pausedAt).getTime())
  }),
  complete: (workout) => buildFinishedWorkoutData(workout, 'COMPLETED'),
  abandon: (workout) => buildFinishedWorkoutData(workout, 'ABANDONED')
}
const WORKOUT_ACTIONS = Object.keys(STATUS_UPDATE_BUILDERS)

const hasOpenSets = async (workoutId) => {
  const missingSets = await prisma.workoutSet.count({
    where: {
      workoutId,
      completedAt: null
    }
  })
  return missingSets > 0
}

const buildProgressSetsData = (completedSets, userId) => {
  const planExerciseIds = []
  const progressSetsData = []
  let currentPlanExerciseId = null
  let currentSetNumber = 0

  for (const set of completedSets) {
    if (set.planExerciseId !== currentPlanExerciseId) {
      currentPlanExerciseId = set.planExerciseId
      currentSetNumber = 0
      planExerciseIds.push(currentPlanExerciseId)
    }

    currentSetNumber += 1
    progressSetsData.push({
      userId,
      planExerciseId: currentPlanExerciseId,
      setNumber: currentSetNumber,
      weight: set.weight,
      reps: set.reps
    })
  }

  return { planExerciseIds, progressSetsData }
}

const syncProgressSets = async (tx, workoutId, userId) => {
  const completedSets = await tx.workoutSet.findMany({
    where: {
      workoutId,
      completedAt: { not: null },
      reps: { not: null }
    },
    orderBy: [
      { planExerciseId: 'asc' },
      { setNumber: 'asc' }
    ]
  })

  const { planExerciseIds, progressSetsData } = buildProgressSetsData(completedSets, userId)

  if (planExerciseIds.length > 0) {
    await tx.planExerciseProgressSet.deleteMany({
      where: {
        userId,
        planExerciseId: { in: planExerciseIds }
      }
    })
  }

  if (progressSetsData.length > 0) {
    await tx.planExerciseProgressSet.createMany({ data: progressSetsData })
  }
}

const completeWorkout = (id, updateData, forceComplete, locale, userId) => {
  return prisma.$transaction(async (tx) => {
    if (forceComplete) {
      await tx.workoutSet.updateMany({
        where: {
          workoutId: id,
          completedAt: null
        },
        data: {
          reps: 0
        }
      })
    }
    const updatedWorkout = await tx.workout.update({
      where: { id },
      data: updateData,
      include: buildWorkoutSetsInclude(locale, userId)
    })

    await syncProgressSets(tx, id, userId)

    return updatedWorkout
  })
}

const saveWorkoutStatus = (id, action, updateData, forceComplete, locale, userId) => {
  if (action === 'complete') {
    return completeWorkout(id, updateData, forceComplete, locale, userId)
  }

  return prisma.workout.update({
    where: { id },
    data: updateData,
    include: buildWorkoutSetsInclude(locale, userId)
  })
}

const updateWorkoutStatus = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const { action, forceComplete } = req.body
  const locale = getRequestLocale(req)

  try {
    const workout = await prisma.workout.findUnique({ where: { id } })

    const accessError = sendWorkoutAccessError(res, workout, id, userId, 'update')
    if (accessError) return accessError

    if (!WORKOUT_ACTIONS.includes(action)) {
      return sendValidationError(res, { action: FIELD_ERROR_CODES.INVALID_OPTION })
    }

    if (!ACTION_ALLOWED_STATUSES[action].includes(workout.status)) {
      return sendInvalidRequestError(res, `Cannot ${action} a workout with status ${workout.status}`)
    }

    if (action === 'complete' && !forceComplete && await hasOpenSets(id)) {
      return sendConflictError(res, 'Not all sets are completed')
    }

    const updateData = STATUS_UPDATE_BUILDERS[action](workout)
    const updated = await saveWorkoutStatus(id, action, updateData, forceComplete, locale, userId)

    const feedbackMap = await getExerciseExecutionFeedbackMap(userId, collectWorkoutExerciseIds(updated))
    applyWorkoutTranslations(updated, feedbackMap)
    updated.personalRecords = await getPersonalRecords(prisma, updated)
    LOG.info(`Updated workout ${id} status to ${updated.status}`)
    return res.status(200).send(updated)
  } catch (e) {
    return next(e)
  }
}

const updateSet = async (req, res, next) => {
  const { id, setId } = req.params
  const userId = req.session.user.id
  const { weight, reps } = req.body
  const locale = getRequestLocale(req)

  try {
    const workout = await prisma.workout.findUnique({ where: { id } })

    const accessError = sendWorkoutAccessError(res, workout, id, userId, 'update')
    if (accessError) return accessError

    const set = await prisma.workoutSet.findFirst({
      where: { id: setId, workoutId: id }
    })

    if (!set) {
      LOG.info(`Set ${setId} not found in workout ${id}`)
      return sendNotFoundError(res, 'Set not found')
    }

    const updated = await prisma.workoutSet.update({
      where: { id: setId },
      data: { weight, reps },
      include: {
        planExercise: buildPlanExerciseInclude(locale, userId)
      }
    })

    const feedbackMap = await getExerciseExecutionFeedbackMap(userId, [updated.planExercise.exercise.id])
    applyExerciseTranslations(updated.planExercise.exercise, feedbackMap)
    LOG.info(`Updated set ${setId} in workout ${id}`)
    return res.status(200).send(updated)
  } catch (e) {
    return next(e)
  }
}

const completeSet = async (req, res, next) => {
  const { id, setId } = req.params
  const userId = req.session.user.id
  const locale = getRequestLocale(req)

  try {
    const workout = await prisma.workout.findUnique({
      where: { id },
      include: { sets: { orderBy: { sortOrder: 'asc' } } }
    })

    const accessError = sendWorkoutAccessError(res, workout, id, userId, 'update')
    if (accessError) return accessError

    const setIndex = workout.sets.findIndex(s => s.id === setId)
    if (setIndex === -1) {
      LOG.info(`Set ${setId} not found in workout ${id}`)
      return sendNotFoundError(res, 'Set not found')
    }

    const set = workout.sets[setIndex]
    if (set.completedAt) {
      LOG.info(`Set ${setId} already completed`)
      return sendInvalidRequestError(res, 'Set is already completed')
    }

    const updated = await prisma.workoutSet.update({
      where: { id: setId },
      data: { completedAt: new Date() },
      include: {
        planExercise: buildPlanExerciseInclude(locale, userId)
      }
    })

    const feedbackMap = await getExerciseExecutionFeedbackMap(userId, [updated.planExercise.exercise.id])
    applyExerciseTranslations(updated.planExercise.exercise, feedbackMap)

    const nextSet = workout.sets[setIndex + 1] || null

    LOG.info(`Completed set ${setId} in workout ${id}`)
    return res.status(200).send({
      set: updated,
      restSeconds: updated.restSeconds || updated.planExercise?.exercise?.recommendedRestSeconds || 90,
      nextSetId: nextSet?.id || null
    })
  } catch (e) {
    return next(e)
  }
}

const updateExerciseExecutionFeedback = async (req, res, next) => {
  const { id, exerciseId } = req.params
  const userId = req.session.user.id
  const { feedback } = req.body

  if (!EXERCISE_EXECUTION_FEEDBACKS.includes(feedback)) {
    return sendValidationError(res, { feedback: FIELD_ERROR_CODES.INVALID_OPTION })
  }

  try {
    const workout = await prisma.workout.findUnique({ where: { id } })

    const accessError = sendWorkoutAccessError(res, workout, id, userId, 'update')
    if (accessError) return accessError

    const workoutSet = await prisma.workoutSet.findFirst({
      where: {
        workoutId: id,
        planExercise: { exerciseId }
      },
      select: { id: true }
    })

    if (!workoutSet) {
      LOG.info(`Exercise ${exerciseId} not found in workout ${id}`)
      return sendNotFoundError(res, 'Exercise not found in workout')
    }

    await prisma.userExerciseExecutionFeedback.upsert({
      where: {
        userId_exerciseId: {
          userId,
          exerciseId
        }
      },
      update: { feedback },
      create: {
        userId,
        exerciseId,
        feedback
      }
    })

    LOG.info(`Updated execution feedback for exercise ${exerciseId} in workout ${id}`)
    return res.status(200).send({
      exerciseId,
      feedback
    })
  } catch (e) {
    return next(e)
  }
}

const deleteWorkout = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const workout = await prisma.workout.findUnique({ where: { id } })

    const accessError = sendWorkoutAccessError(res, workout, id, userId, 'delete')
    if (accessError) return accessError

    await prisma.workout.delete({ where: { id } })
    LOG.info(`Deleted workout ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

module.exports = {
  getWorkouts,
  getActiveWorkout,
  getWorkoutStartOptions,
  getWorkout,
  createWorkout,
  updateWorkoutStatus,
  updateSet,
  completeSet,
  updateExerciseExecutionFeedback,
  deleteWorkout,
  buildWorkoutWhere,
  buildWorkoutQuery
}
