const prisma = require('../data/prisma')
const LOG = new Logger('EXERCISES')
const { getRequestLocale } = require('../common/locale')
const { FIELD_ERROR_CODES } = require('../constants/api-error-codes')
const { sendValidationError, sendForbiddenError, sendNotFoundError } = require('../server/api-errors')

const applyVariantTranslations = (exercise) => {
  for (const variant of exercise.variants) {
    const translation = variant.translations[0]
    if (exercise.isSystem && translation) {
      variant.title = translation.title
      if (translation.description !== undefined && translation.description !== null) {
        variant.description = translation.description
      }
    }
    delete variant.translations
  }
}

const applyExerciseTranslations = (exercise) => {
  const translation = exercise.translations[0]
  if (exercise.isSystem && translation) {
    exercise.name = translation.name
    exercise.description = translation.description
  }
  delete exercise.translations
  applyVariantTranslations(exercise)
}

const buildExerciseWhere = (req, locale) => {
  const { search, muscleGroup, equipment, category, onlyFavorites, onlyOwn } = req.query
  const userId = req.session.user.id
  const where = {}

  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { translations: { some: { locale, name: { contains: search, mode: 'insensitive' } } } }
    ]
  }
  if (muscleGroup) {
    where.muscleGroups = { has: muscleGroup }
  }
  if (equipment) {
    where.equipment = equipment
  }
  if (category) {
    where.category = category
  }
  if (onlyFavorites) {
    where.userFavorites = { some: { userId } }
  }
  if (onlyOwn) {
    where.createdById = userId
  }

  return where
}

const buildExerciseQuery = (req) => {
  const { skip } = req.query
  const locale = getRequestLocale(req)
  const where = buildExerciseWhere(req, locale)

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
      variants: {
        select: {
          id: true,
          title: true,
          translations: {
            where: { locale },
            select: { title: true }
          }
        }
      },
      _count: { select: { variants: true } }
    }
  }
}

const getExercises = async (req, res, next) => {
  const { count } = req.query

  try {
    if (count) {
      const locale = getRequestLocale(req)
      const where = buildExerciseWhere(req, locale)
      const total = await prisma.exercise.count({ where })
      LOG.info(`Counted ${total} exercises`)
      return res.status(200).send(`${total}`)
    }

    const query = buildExerciseQuery(req)
    const exercises = await prisma.exercise.findMany(query)
    exercises.forEach(applyExerciseTranslations)
    LOG.info(`Fetched ${exercises.length} exercises`)
    return res.status(200).send(exercises)
  } catch (e) {
    return next(e)
  }
}

const getExercise = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const locale = getRequestLocale(req)

  try {
    const exercise = await prisma.exercise.findUnique({
      where: { id },
      include: {
        translations: {
          where: { locale },
          select: { name: true, description: true }
        },
        variants: {
          include: {
            translations: {
              where: { locale },
              select: { title: true, description: true }
            }
          }
        },
        images: { orderBy: { sortOrder: 'asc' } },
        userFavorites: { where: { userId } }
      }
    })

    if (!exercise) {
      LOG.info(`Exercise ${id} not found`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    applyExerciseTranslations(exercise)

    const result = {
      ...exercise,
      isFavorite: exercise.userFavorites.length > 0
    }
    delete result.userFavorites

    LOG.info(`Fetched exercise ${id}`)
    return res.status(200).send(result)
  } catch (e) {
    return next(e)
  }
}

const createExercise = async (req, res, next) => {
  const userId = req.session.user.id

  try {
    const exercise = await prisma.exercise.create({
      data: {
        ...req.body,
        createdById: userId,
        isSystem: false
      }
    })
    LOG.info(`Created exercise ${exercise.id} by user ${userId}`)
    return res.status(201).send(exercise)
  } catch (e) {
    return next(e)
  }
}

const updateExercise = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const existing = await prisma.exercise.findUnique({ where: { id } })

    if (!existing) {
      LOG.info(`Exercise ${id} not found for update`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    if (existing.isSystem) {
      LOG.info(`Cannot edit system exercise ${id}`)
      return sendForbiddenError(res, 'System exercises cannot be edited')
    }

    if (existing.createdById !== userId) {
      LOG.info(`User ${userId} not authorized to edit exercise ${id}`)
      return sendForbiddenError(res, 'Only own exercises can be edited')
    }

    const updated = await prisma.exercise.update({
      where: { id },
      data: req.body
    })
    LOG.info(`Updated exercise ${id}`)
    return res.status(200).send(updated)
  } catch (e) {
    return next(e)
  }
}

const deleteExercise = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const existing = await prisma.exercise.findUnique({ where: { id } })

    if (!existing) {
      LOG.info(`Exercise ${id} not found for deletion`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    if (existing.isSystem) {
      LOG.info(`Cannot delete system exercise ${id}`)
      return sendForbiddenError(res, 'System exercises cannot be deleted')
    }

    if (existing.createdById !== userId) {
      LOG.info(`User ${userId} not authorized to delete exercise ${id}`)
      return sendForbiddenError(res, 'Only own exercises can be deleted')
    }

    await prisma.exercise.delete({ where: { id } })
    LOG.info(`Deleted exercise ${id}`)
    return res.status(204).send()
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

const forkExercise = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id
  const locale = getRequestLocale(req)

  try {
    const original = await prisma.exercise.findUnique({
      where: { id },
      include: {
        images: true,
        translations: {
          where: { locale },
          select: { name: true, description: true }
        }
      }
    })

    if (!original) {
      LOG.info(`Exercise ${id} not found for forking`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    const translation = original.translations[0]
    const name = original.isSystem && translation ? translation.name : original.name
    const description = original.isSystem && translation ? translation.description : original.description

    const forked = await prisma.exercise.create({
      data: {
        name,
        description,
        muscleGroups: original.muscleGroups,
        category: original.category,
        equipment: original.equipment,
        videoUrl: original.videoUrl,
        recommendedRestSeconds: original.recommendedRestSeconds,
        isSystem: false,
        forkedFromId: id,
        createdById: userId
      }
    })

    LOG.info(`Forked exercise ${id} to ${forked.id} by user ${userId}`)
    return res.status(201).send(forked)
  } catch (e) {
    return next(e)
  }
}

const addVariant = async (req, res, next) => {
  const { id } = req.params
  const { title, description, equipment } = req.body
  const userId = req.session.user.id

  try {
    const exercise = await prisma.exercise.findUnique({ where: { id } })

    if (!exercise) {
      LOG.info(`Exercise ${id} not found`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    if (exercise.isSystem) {
      LOG.info(`Cannot add variant to system exercise ${id}`)
      return sendForbiddenError(res, 'Variants cannot be added to system exercises')
    }

    if (exercise.createdById !== userId) {
      LOG.info(`User ${userId} not authorized to add variant to exercise ${id}`)
      return sendForbiddenError(res, 'Variants can only be added to own exercises')
    }

    const variant = await prisma.exerciseVariant.create({
      data: {
        title,
        description,
        equipment,
        exerciseId: id
      }
    })

    LOG.info(`Created variant ${variant.id} for exercise ${id}`)
    return res.status(201).send(variant)
  } catch (e) {
    return next(e)
  }
}

const addFavorite = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const exercise = await prisma.exercise.findUnique({ where: { id } })

    if (!exercise) {
      LOG.info(`Exercise ${id} not found for favorite`)
      return sendNotFoundError(res, 'Exercise not found')
    }

    await prisma.userExerciseFavorite.upsert({
      where: { userId_exerciseId: { userId, exerciseId: id } },
      update: {},
      create: { userId, exerciseId: id }
    })

    LOG.info(`User ${userId} favorited exercise ${id}`)
    return res.status(201).send()
  } catch (e) {
    return next(e)
  }
}

const removeFavorite = async (req, res, next) => {
  const { id } = req.params
  const userId = req.session.user.id

  try {
    const { count } = await prisma.userExerciseFavorite.deleteMany({
      where: { userId, exerciseId: id }
    })

    if (count === 0) {
      LOG.info(`Favorite not found for user ${userId} on exercise ${id}`)
      return sendNotFoundError(res, 'Favorite not found')
    }

    LOG.info(`User ${userId} unfavorited exercise ${id}`)
    return res.status(204).send()
  } catch (e) {
    return next(e)
  }
}

module.exports = {
  getExercises,
  getExercise,
  createExercise,
  updateExercise,
  getExerciseNoteHistory,
  createExerciseNote,
  updateExerciseNote,
  deleteExercise,
  forkExercise,
  addVariant,
  addFavorite,
  removeFavorite,
  buildExerciseWhere,
  buildExerciseQuery
}
