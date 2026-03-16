const prisma = require('../srv/data/prisma')

const migrateExerciseNotesToHistory = async () => {
  const existingNotes = await prisma.exerciseNote.findMany({
    select: {
      userId: true,
      exerciseId: true,
      note: true,
      createdAt: true,
      updatedAt: true
    }
  })

  let createdCount = 0
  let skippedCount = 0

  for (const existingNote of existingNotes) {
    const historyEntry = await prisma.exerciseNoteHistory.findFirst({
      where: {
        userId: existingNote.userId,
        exerciseId: existingNote.exerciseId
      },
      select: { id: true }
    })

    if (historyEntry) {
      skippedCount += 1
      continue
    }

    await prisma.exerciseNoteHistory.create({
      data: {
        userId: existingNote.userId,
        exerciseId: existingNote.exerciseId,
        note: existingNote.note,
        createdAt: existingNote.createdAt,
        updatedAt: existingNote.updatedAt
      }
    })

    createdCount += 1
  }

  return {
    total: existingNotes.length,
    createdCount,
    skippedCount
  }
}

const run = async () => {
  try {
    const result = await migrateExerciseNotesToHistory()
    console.log(`Exercise note history migration finished. Total: ${result.total}, created: ${result.createdCount}, skipped: ${result.skippedCount}`)
  } catch (e) {
    console.error('Exercise note history migration failed', e)
    process.exitCode = 1
  } finally {
    await prisma.$disconnect()
  }
}

run()
