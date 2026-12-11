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
    select: { name: true, description: true }
  },
  userFavorites: {
    where: { userId: req.session.user.id },
    select: { userId: true }
  }
})

// Only system exercises have translations, own exercises keep their stored name and description
const toExerciseRecord = (exercise) => {
  const translation = exercise.translations[0] || exercise
  return {
    id: exercise.id,
    name: translation.name,
    description: translation.description,
    muscleGroups: exercise.muscleGroups,
    category: exercise.category,
    equipment: exercise.equipment,
    videoUrl: exercise.videoUrl,
    recommendedRestSeconds: exercise.recommendedRestSeconds,
    isSystem: exercise.isSystem,
    forkedFromId: exercise.forkedFromId,
    createdById: exercise.createdById,
    isFavorite: exercise.userFavorites.length > 0,
    updatedAt: exercise.updatedAt
  }
}

const getExerciseSnapshot = async (req, res, next) => {
  const userId = req.session.user.id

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
  const userId = req.session.user.id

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
  const userId = req.session.user.id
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
    const workoutUsages = await prisma.workoutSet.count({ where: { exerciseId: id } })
    if (planUsages > 0 || workoutUsages > 0) {
      LOG.info(`Exercise ${id} is used in ${planUsages} plan exercises and ${workoutUsages} workout sets`)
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
  const userId = req.session.user.id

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

const getExerciseNoteHistory = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const exercise = await prisma.exercise.findUnique({
      where: { id },
      select: { id: true }
    })

    if (!exercise) {
      LOG.info(`Exercise ${id} not found for note history`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    const notes = await prisma.exerciseNoteHistory.findMany({
      where: { userId, exerciseId: id },
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        note: true,
        createdAt: true,
        updatedAt: true
      }
    })

    LOG.info(`Loaded ${notes.length} note history entries for exercise ${id} by user ${userId}`)
    return res.status(200).send({
      exerciseId: id,
      notes
    })
  } catch (e) {
    return next(e)
  }
}

const createExerciseNote = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const trimmedNote = req.body.note.trim()

  if (!trimmedNote) return sendValidationError(res, { note: FIELD_ERROR_CODES.REQUIRED })

  try {
    const exercise = await prisma.exercise.findUnique({
      where: { id },
      select: { id: true }
    })

    if (!exercise) {
      LOG.info(`Exercise ${id} not found for note creation`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    const createdNote = await prisma.$transaction(async (tx) => {
      const historyEntry = await tx.exerciseNoteHistory.create({
        data: {
          userId,
          exerciseId: id,
          note: trimmedNote
        }
      })

      const latestNote = await tx.exerciseNote.upsert({
        where: { userId_exerciseId: { userId, exerciseId: id } },
        update: { note: trimmedNote },
        create: { userId, exerciseId: id, note: trimmedNote },
        select: {
          updatedAt: true
        }
      })

      return {
        historyEntry,
        latestNoteCreatedAt: latestNote.updatedAt
      }
    })

    LOG.info(`Created note history entry ${createdNote.historyEntry.id} for exercise ${id} by user ${userId}`)
    return res.status(201).send({
      exerciseId: id,
      latestNote: createdNote.historyEntry.note,
      latestNoteCreatedAt: createdNote.latestNoteCreatedAt,
      note: createdNote.historyEntry
    })
  } catch (e) {
    return next(e)
  }
}

const updateExerciseNote = async (req, res, next) => {
  const { id, noteId } = req.params
  const userId = req.session.user.id
  const trimmedNote = req.body.note.trim()

  if (!trimmedNote) return sendValidationError(res, { note: FIELD_ERROR_CODES.REQUIRED })

  try {
    const exercise = await prisma.exercise.findUnique({
      where: { id },
      select: { id: true }
    })

    if (!exercise) {
      LOG.info(`Exercise ${id} not found for note update`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    const existingNote = await prisma.exerciseNoteHistory.findFirst({
      where: {
        id: noteId,
        userId,
        exerciseId: id
      },
      select: { id: true }
    })

    if (!existingNote) {
      LOG.info(`Note ${noteId} not found for exercise ${id} by user ${userId}`)
      return sendNotFoundError(res, 'Note not found')
    }

    const updateResult = await prisma.$transaction(async (tx) => {
      const updatedNote = await tx.exerciseNoteHistory.update({
        where: { id: noteId },
        data: { note: trimmedNote },
        select: {
          id: true,
          note: true,
          createdAt: true,
          updatedAt: true
        }
      })

      const latestNote = await tx.exerciseNoteHistory.findFirst({
        where: { userId, exerciseId: id },
        orderBy: { createdAt: 'desc' },
        select: { id: true }
      })

      const isLatest = latestNote.id === noteId
      let latestNoteCreatedAt = null
      if (isLatest) {
        const latestNote = await tx.exerciseNote.upsert({
          where: { userId_exerciseId: { userId, exerciseId: id } },
          update: { note: trimmedNote },
          create: { userId, exerciseId: id, note: trimmedNote },
          select: {
            updatedAt: true
          }
        })
        latestNoteCreatedAt = latestNote.updatedAt
      }

      return { updatedNote, isLatest, latestNoteCreatedAt }
    })

    LOG.info(`Updated note ${noteId} for exercise ${id} by user ${userId}`)
    return res.status(200).send({
      exerciseId: id,
      latestNote: updateResult.isLatest ? updateResult.updatedNote.note : null,
      latestNoteCreatedAt: updateResult.latestNoteCreatedAt,
      note: updateResult.updatedNote
    })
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
  getExerciseNoteHistory,
  createExerciseNote,
  updateExerciseNote
}
