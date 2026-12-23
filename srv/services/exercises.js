const prisma = require('../data/prisma')
const LOG = new Logger('EXERCISES')
const { getRequestLocale } = require('../common/locale')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const {
  sendValidationError,
  sendForbiddenError,
  sendNotFoundError,
  sendConflictError,
  sendExerciseInUseError
} = require('../server/api-errors')

const visibleWhere = (userId) => ({ OR: [{ isSystem: true }, { createdById: userId }] })

const recordInclude = (req) => ({
  translations: {
    where: { locale: getRequestLocale(req) },
    select: { name: true, description: true, summary: true, searchTerms: true }
  },
  userFavorites: {
    where: { userId: req.user.id },
    select: { userId: true }
  },
  userExecutionFeedbacks: {
    where: { userId: req.user.id },
    select: { feedback: true }
  },
  exerciseNotes: {
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' }
  }
})

const toExerciseNoteRecord = (note) => ({
  id: note.id,
  exerciseId: note.exerciseId,
  note: note.note,
  createdAt: note.createdAt,
  updatedAt: note.updatedAt
})

// Only system exercises have translations, own exercises keep their stored texts
const toExerciseRecord = (exercise) => {
  const translation = exercise.translations[0] || exercise
  return {
    id: exercise.id,
    name: translation.name,
    description: translation.description,
    summary: translation.summary,
    searchTerms: translation.searchTerms,
    muscleGroups: exercise.muscleGroups,
    primaryMuscles: exercise.primaryMuscles,
    secondaryMuscles: exercise.secondaryMuscles,
    category: exercise.category,
    equipment: exercise.equipment,
    laterality: exercise.laterality,
    videoUrl: exercise.videoUrl,
    recommendedRestSeconds: exercise.recommendedRestSeconds,
    isSystem: exercise.isSystem,
    forkedFromId: exercise.forkedFromId,
    createdById: exercise.createdById,
    isFavorite: exercise.userFavorites.length > 0,
    executionFeedback: exercise.userExecutionFeedbacks[0]?.feedback ?? null,
    notes: exercise.exerciseNotes.map(toExerciseNoteRecord),
    updatedAt: exercise.updatedAt
  }
}

const getExerciseSnapshot = async (req, res, next) => {
  const userId = req.user.id

  try {
    const exercises = await prisma.exercise.findMany({
      where: visibleWhere(userId),
      include: recordInclude(req)
    })
    LOG.info(`Loaded exercise snapshot with ${exercises.length} exercises for user ${userId}`)
    return res.status(200).send(exercises.map(toExerciseRecord))
  } catch (e) {
    return next(e)
  }
}

// Duplicate muscle groups would break the primary key of the client table
const uniqueMuscleGroups = ({ muscleGroups }) => muscleGroups && { muscleGroups: [...new Set(muscleGroups)] }

const isVisibleExercise = async (id, userId) => {
  const count = await prisma.exercise.count({ where: { id, ...visibleWhere(userId) } })
  return count > 0
}

const createExercise = async (req, res, next) => {
  const { id, forkedFromId } = req.body
  const userId = req.user.id

  try {
    const existing = await prisma.exercise.findUnique({ where: { id }, include: recordInclude(req) })

    if (existing && existing.createdById !== userId) {
      LOG.info(`Exercise id ${id} already belongs to another owner`)
      return sendConflictError(res, 'Exercise id already exists')
    }

    if (existing) {
      LOG.info(`Exercise ${id} already created by user ${userId}`)
      return res.status(200).send(toExerciseRecord(existing))
    }

    if (forkedFromId && !(await isVisibleExercise(forkedFromId, userId))) {
      LOG.info(`Fork source ${forkedFromId} not visible for user ${userId}`)
      return sendValidationError(res, { forkedFromId: FIELD_ERROR_CODES.NOT_FOUND })
    }

    const exercise = await prisma.exercise.create({
      data: { ...req.body, ...uniqueMuscleGroups(req.body), createdById: userId, isSystem: false },
      include: recordInclude(req)
    })
    LOG.info(`Created exercise ${id} by user ${userId}`)
    return res.status(201).send(toExerciseRecord(exercise))
  } catch (e) {
    return next(e)
  }
}

// System exercises have no owner, so the owner check also rejects them
const findOwnExercise = async (req, res) => {
  const { id } = req.params
  const userId = req.user.id
  const exercise = await prisma.exercise.findUnique({ where: { id }, select: { createdById: true } })

  if (!exercise) {
    LOG.info(`Exercise ${id} not found`)
    sendNotFoundError(res, 'Exercise not found')
    return null
  }

  if (exercise.createdById !== userId) {
    LOG.info(`User ${userId} is not the owner of exercise ${id}`)
    sendForbiddenError(res, 'Only own exercises can be changed')
    return null
  }

  return exercise
}

const updateExercise = async (req, res, next) => {
  const { id } = req.params

  try {
    if (!(await findOwnExercise(req, res))) return

    const exercise = await prisma.exercise.update({
      where: { id },
      data: { ...req.body, ...uniqueMuscleGroups(req.body) },
      include: recordInclude(req)
    })
    LOG.info(`Updated exercise ${id}`)
    return res.status(200).send(toExerciseRecord(exercise))
  } catch (e) {
    return next(e)
  }
}

const deleteExercise = async (req, res, next) => {
  const { id } = req.params

  try {
    if (!(await findOwnExercise(req, res))) return

    const planUsages = await prisma.planExercise.count({ where: { exerciseId: id } })
    const workoutUsages = await prisma.workoutSet.count({ where: { exerciseId: id } }) +
      await prisma.workoutExercise.count({ where: { exerciseId: id } })
    if (planUsages > 0 || workoutUsages > 0) {
      LOG.info(`Exercise ${id} is used in ${planUsages} plan exercises and ${workoutUsages} workout sets or workout exercises`)
      return sendExerciseInUseError(res)
    }

    await prisma.exercise.delete({ where: { id } })
    LOG.info(`Deleted exercise ${id}`)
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
    if (!(await isVisibleExercise(id, userId))) {
      LOG.info(`Exercise ${id} not visible for user ${userId}`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    if (isFavorite) {
      await prisma.userExerciseFavorite.upsert({
        where: { userId_exerciseId: { userId, exerciseId: id } },
        update: {},
        create: { userId, exerciseId: id }
      })
    } else {
      await prisma.userExerciseFavorite.deleteMany({ where: { userId, exerciseId: id } })
    }

    LOG.info(`User ${userId} set favorite of exercise ${id} to ${isFavorite}`)
    return res.status(200).send({ exerciseId: id, isFavorite })
  } catch (e) {
    return next(e)
  }
}

const setExecutionFeedback = async (req, res, next) => {
  const { id } = req.params
  const { feedback } = req.body
  const userId = req.user.id

  try {
    if (!(await isVisibleExercise(id, userId))) {
      LOG.info(`Exercise ${id} not visible for user ${userId}`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    await prisma.userExerciseExecutionFeedback.upsert({
      where: { userId_exerciseId: { userId, exerciseId: id } },
      update: { feedback },
      create: { userId, exerciseId: id, feedback }
    })
    LOG.info(`User ${userId} set execution feedback of exercise ${id} to ${feedback}`)
    return res.status(200).send({ exerciseId: id, feedback })
  } catch (e) {
    return next(e)
  }
}

const blankNoteError = (res, { note }) => {
  if (note.trim()) return false
  sendValidationError(res, { note: FIELD_ERROR_CODES.REQUIRED })
  return true
}

const createNote = async (req, res, next) => {
  const { id } = req.params
  const { id: noteId, note, createdAt } = req.body
  const userId = req.user.id

  if (blankNoteError(res, req.body)) return

  try {
    if (!(await isVisibleExercise(id, userId))) {
      LOG.info(`Exercise ${id} not visible for user ${userId}`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    const existing = await prisma.exerciseNote.findUnique({ where: { id: noteId } })

    if (existing && (existing.userId !== userId || existing.exerciseId !== id)) {
      LOG.info(`Note id ${noteId} already belongs to another user or exercise`)
      return sendConflictError(res, 'Note id already exists')
    }

    if (existing) {
      LOG.info(`Note ${noteId} already created on exercise ${id} by user ${userId}`)
      return res.status(200).send(toExerciseNoteRecord(existing))
    }

    const created = await prisma.exerciseNote.create({
      data: { id: noteId, note, createdAt: new Date(createdAt), userId, exerciseId: id }
    })
    LOG.info(`Created note ${noteId} on exercise ${id} by user ${userId}`)
    return res.status(201).send(toExerciseNoteRecord(created))
  } catch (e) {
    return next(e)
  }
}

const ownNoteWhere = (req) => ({ id: req.params.noteId, exerciseId: req.params.id, userId: req.user.id })

const updateNote = async (req, res, next) => {
  const { noteId } = req.params

  if (blankNoteError(res, req.body)) return

  try {
    const { count } = await prisma.exerciseNote.updateMany({ where: ownNoteWhere(req), data: { note: req.body.note } })
    if (count === 0) {
      LOG.info(`Note ${noteId} not found for user ${req.user.id}`)
      return sendNotFoundError(res, 'Note not found')
    }

    const note = await prisma.exerciseNote.findUnique({ where: { id: noteId } })
    LOG.info(`Updated note ${noteId}`)
    return res.status(200).send(toExerciseNoteRecord(note))
  } catch (e) {
    return next(e)
  }
}

const deleteNote = async (req, res, next) => {
  const { noteId } = req.params

  try {
    const { count } = await prisma.exerciseNote.deleteMany({ where: ownNoteWhere(req) })
    if (count === 0) {
      LOG.info(`Note ${noteId} not found for user ${req.user.id}`)
      return sendNotFoundError(res, 'Note not found')
    }

    LOG.info(`Deleted note ${noteId}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

module.exports = {
  visibleWhere,
  getExerciseSnapshot,
  createExercise,
  updateExercise,
  deleteExercise,
  setFavorite,
  setExecutionFeedback,
  createNote,
  updateNote,
  deleteNote
}
