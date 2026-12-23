const { randomUUID } = require('crypto')
const prisma = require('../../srv/data/prisma')
const { catalog, seedExercises, systemExercises } = require('../../srv/data/seed/exercises')
const { GET, POST, PATCH, PUT, DELETE } = server.httpOperations()

const RECORD_KEYS = [
  'id', 'name', 'description', 'summary', 'searchTerms', 'muscleGroups', 'primaryMuscles', 'secondaryMuscles', 'category', 'equipment', 'laterality', 'videoUrl',
  'recommendedRestSeconds', 'isSystem', 'forkedFromId', 'createdById', 'isFavorite', 'executionFeedback', 'notes', 'updatedAt'
]

const NOTE_KEYS = ['id', 'exerciseId', 'note', 'createdAt', 'updatedAt']

const expectApiError = (result, status, code) => {
  expect(result.status).to.equal(status)
  expect(result.data.code).to.equal(code)
}

const exerciseBody = (overrides = {}) => ({
  id: randomUUID(),
  name: 'Test Exercise',
  description: 'Test description',
  category: 'COMPOUND',
  muscleGroups: ['CHEST', 'TRICEPS'],
  equipment: 'DUMBBELL',
  ...overrides
})

const planBody = (name) => ({ id: randomUUID(), name })

const planExerciseBody = (exerciseId) => ({ id: randomUUID(), exerciseId, sortOrder: 0, sets: 3, minReps: 8, maxReps: 12 })

const noteBody = (overrides = {}) => ({ id: randomUUID(), note: 'Keep elbows tucked', createdAt: '2026-12-01T10:00:00.000Z', ...overrides })

const loadSnapshot = async () => {
  const result = await GET('/exercises/snapshot')
  expect(result.status).to.equal(200)
  return result.data
}

describe('Exercise endpoints', () => {
  let createdExerciseId
  let foreignExerciseId
  let systemExercise

  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    // The standard user owns the foreign exercise, all other steps run as admin
    server.setAuth('standard')
    const foreign = await POST('/exercises', exerciseBody({ name: 'Foreign Exercise' }))
    expect(foreign.status).to.equal(201)
    foreignExerciseId = foreign.data.id
    server.setAuth('admin')
    systemExercise = (await loadSnapshot()).find(exercise => exercise.isSystem)
  })

  describe('Authorization', () => {
    after(async () => {
      server.setAuth('admin')
    })

    it('should return 401 AUTHENTICATION_REQUIRED for the snapshot without user', async () => {
      // Dev auth resolves no user for an unknown user id
      server.setUser(999999)
      const result = await GET('/exercises/snapshot')
      expectApiError(result, 401, 'AUTHENTICATION_REQUIRED')
    })
  })

  describe('POST /exercises', () => {
    it('should create a new exercise with the device id', async () => {
      const body = exerciseBody()
      const result = await POST('/exercises', body)
      expect(result.status).to.equal(201)
      expect(result.data).to.have.all.keys(RECORD_KEYS)
      expect(result.data).to.include({ id: body.id, name: 'Test Exercise', isSystem: false, isFavorite: false, forkedFromId: null, createdById: 2, laterality: 'EITHER' })
      expect(result.data.muscleGroups).to.deep.equal(['CHEST', 'TRICEPS'])
      createdExerciseId = result.data.id
    })

    it('should return the stored exercise for a resend of the same id', async () => {
      const result = await POST('/exercises', exerciseBody({ id: createdExerciseId, name: 'Changed On Resend' }))
      expect(result.status).to.equal(200)
      expect(result.data.id).to.equal(createdExerciseId)
      expect(result.data.name).to.equal('Test Exercise')
    })

    it('should return 409 CONFLICT for the id of a foreign exercise', async () => {
      const result = await POST('/exercises', exerciseBody({ id: foreignExerciseId }))
      expectApiError(result, 409, 'CONFLICT')
    })

    it('should default the description to an empty string', async () => {
      const result = await POST('/exercises', { id: randomUUID(), name: 'No Description', category: 'ISOLATION' })
      expect(result.status).to.equal(201)
      expect(result.data.description).to.equal('')
      expect(result.data.muscleGroups).to.deep.equal([])
    })

    it('should create a copy of a system exercise with forkedFromId', async () => {
      const result = await POST('/exercises', exerciseBody({ name: systemExercise.name, forkedFromId: systemExercise.id }))
      expect(result.status).to.equal(201)
      expect(result.data.forkedFromId).to.equal(systemExercise.id)
      expect(result.data.isSystem).to.equal(false)
    })

    it('should reject a forkedFromId of a foreign exercise with NOT_FOUND', async () => {
      const result = await POST('/exercises', exerciseBody({ forkedFromId: foreignExerciseId }))
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ forkedFromId: 'NOT_FOUND' })
    })

    it('should reject an unknown forkedFromId with NOT_FOUND', async () => {
      const result = await POST('/exercises', exerciseBody({ forkedFromId: 'non-existent-id' }))
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ forkedFromId: 'NOT_FOUND' })
    })

    it('should reject an id that is not a UUID', async () => {
      const result = await POST('/exercises', exerciseBody({ id: 'not-a-uuid' }))
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ id: 'INVALID_TYPE' })
    })

    it('should require id, name and category', async () => {
      const result = await POST('/exercises', { description: 'Test' })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ id: 'REQUIRED', name: 'REQUIRED', category: 'REQUIRED' })
    })

    it('should reject invalid enum values in the body', async () => {
      const result = await POST('/exercises', exerciseBody({ category: 'FOO', muscleGroups: ['CHEST', 'FOO'] }))
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ category: 'INVALID_OPTION', 'muscleGroups[1]': 'INVALID_OPTION' })
    })

    it('should reject null for not nullable optional fields', async () => {
      const result = await POST('/exercises', exerciseBody({ description: null, muscleGroups: null }))
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ description: 'INVALID_TYPE', muscleGroups: 'INVALID_TYPE' })
    })

    it('should store the laterality and reject null and unknown values', async () => {
      const result = await POST('/exercises', exerciseBody({ laterality: 'UNILATERAL' }))
      expect(result.status).to.equal(201)
      expect(result.data.laterality).to.equal('UNILATERAL')
      const nulls = await POST('/exercises', exerciseBody({ laterality: null }))
      expectApiError(nulls, 422, 'VALIDATION_FAILED')
      expect(nulls.data.fieldErrors).to.deep.equal({ laterality: 'INVALID_TYPE' })
      const unknown = await POST('/exercises', exerciseBody({ laterality: 'LEFT' }))
      expectApiError(unknown, 422, 'VALIDATION_FAILED')
      expect(unknown.data.fieldErrors).to.deep.equal({ laterality: 'INVALID_OPTION' })
    })

    it('should store duplicate muscle groups once', async () => {
      const result = await POST('/exercises', exerciseBody({ muscleGroups: ['CHEST', 'CHEST', 'TRICEPS'] }))
      expect(result.status).to.equal(201)
      expect(result.data.muscleGroups).to.deep.equal(['CHEST', 'TRICEPS'])
    })
  })

  describe('GET /exercises/snapshot', () => {
    after(async () => {
      await PATCH('/user/locale', { locale: 'en' })
    })

    it('should return system and own exercises but no foreign exercise', async () => {
      const snapshot = await loadSnapshot()
      const ids = snapshot.map(exercise => exercise.id)
      expect(ids).to.include(createdExerciseId)
      expect(ids).to.not.include(foreignExerciseId)
      snapshot.forEach(exercise => {
        expect(exercise).to.have.all.keys(RECORD_KEYS)
        expect(exercise.isSystem || exercise.createdById === 2).to.equal(true)
      })
      expect(snapshot.filter(exercise => exercise.isSystem)).to.have.length(systemExercises.length)
    })

    it('should return a system exercise with all details of its catalog entry', async () => {
      const exercise = (await loadSnapshot()).find(({ name }) => name === 'Barbell Romanian deadlift')
      const entry = catalog.find(({ key }) => key === 'barbell-romanian-deadlift')
      expect(exercise).to.deep.include({
        summary: entry.summary.en,
        searchTerms: entry.searchTerms.en,
        muscleGroups: ['HAMSTRINGS', 'GLUTES', 'BACK', 'FOREARMS'],
        primaryMuscles: ['HAMSTRINGS', 'GLUTES'],
        secondaryMuscles: ['LOWER_BACK', 'FOREARMS'],
        category: 'COMPOUND',
        equipment: 'BARBELL',
        laterality: 'BILATERAL',
        recommendedRestSeconds: 240
      })
      expect(exercise.description.split('\n')).to.have.length(entry.instructions.en.length)
    })

    it('should turn a system exercise from before the catalog into its entry when seeding again', async () => {
      const { id } = await prisma.exercise.update({ where: { catalogKey: 'hack-squat' }, data: { catalogKey: null, name: 'Hack squat', summary: '' } })
      await seedExercises()
      const exercises = await prisma.exercise.findMany({ where: { isSystem: true } })
      expect(exercises).to.have.length(systemExercises.length)
      expect(exercises.find(exercise => exercise.id === id)).to.include({
        catalogKey: 'hack-squat', summary: catalog.find(({ key }) => key === 'hack-squat').summary.en
      })
    })

    it('should turn an own exercise of the old web app into its catalog entry when seeding again', async () => {
      const id = 'cmnefvb3v0093md1e0l5wnp7q'
      await prisma.exercise.delete({ where: { catalogKey: 'machine-chest-press' } })
      await prisma.exercise.create({
        data: { id, name: 'Brustpresse', muscleGroups: ['CHEST'], category: 'ISOLATION', equipment: 'MACHINE', createdById: env.devUserId }
      })
      await seedExercises()
      const entry = catalog.find(({ key }) => key === 'machine-chest-press')
      expect(await prisma.exercise.findUnique({ where: { id } })).to.include({
        catalogKey: 'machine-chest-press', name: entry.name.en, isSystem: true, createdById: null
      })
      expect(await prisma.exercise.count({ where: { isSystem: true } })).to.equal(systemExercises.length)
    })

    it('should translate system exercises but not own exercises for a German user', async () => {
      await PATCH('/user/locale', { locale: 'de' })
      const snapshot = await loadSnapshot()
      const incline = snapshot.find(exercise => exercise.name === 'Schrägbankdrücken (Langhantel)')
      const entry = catalog.find(({ key }) => key === 'barbell-incline-bench-press')
      expect(incline.description).to.match(/^1\. /).and.to.include(entry.instructions.de[0])
      expect(incline).to.deep.include({ summary: entry.summary.de, searchTerms: entry.searchTerms.de })
      expect(snapshot.find(exercise => exercise.id === createdExerciseId).name).to.equal('Test Exercise')
    })
  })

  describe('PATCH /exercises/:id', () => {
    it('should update own exercise and return the record', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}`, { name: 'Updated Exercise Name', muscleGroups: ['BACK'] })
      expect(result.status).to.equal(200)
      expect(result.data).to.have.all.keys(RECORD_KEYS)
      expect(result.data.name).to.equal('Updated Exercise Name')
      expect(result.data.muscleGroups).to.deep.equal(['BACK'])
    })

    it('should update the laterality', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}`, { laterality: 'BILATERAL' })
      expect(result.status).to.equal(200)
      expect(result.data.laterality).to.equal('BILATERAL')
      expect((await loadSnapshot()).find(exercise => exercise.id === createdExerciseId).laterality).to.equal('BILATERAL')
    })

    it('should store duplicate muscle groups once', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}`, { muscleGroups: ['BACK', 'BACK'] })
      expect(result.status).to.equal(200)
      expect(result.data.muscleGroups).to.deep.equal(['BACK'])
    })

    it('should reject null for not nullable fields', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}`, { name: null, description: null, category: null, laterality: null, muscleGroups: null })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({
        name: 'INVALID_TYPE', description: 'INVALID_TYPE', category: 'INVALID_TYPE', laterality: 'INVALID_TYPE', muscleGroups: 'INVALID_TYPE'
      })
    })

    it('should return 404 for non-existent exercise', async () => {
      const result = await PATCH('/exercises/non-existent-id', { name: 'Test' })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 403 when editing system exercise', async () => {
      const result = await PATCH(`/exercises/${systemExercise.id}`, { name: 'Hacked Name' })
      expectApiError(result, 403, 'FORBIDDEN')
    })

    it('should return 403 when editing a foreign exercise', async () => {
      const result = await PATCH(`/exercises/${foreignExerciseId}`, { name: 'Hacked Name' })
      expectApiError(result, 403, 'FORBIDDEN')
    })
  })

  describe('PUT /exercises/:id/favorite', () => {
    const isFavoriteInSnapshot = async (id) => {
      const snapshot = await loadSnapshot()
      return snapshot.find(exercise => exercise.id === id).isFavorite
    }

    it('should mark a system exercise as favorite', async () => {
      const result = await PUT(`/exercises/${systemExercise.id}/favorite`, { isFavorite: true })
      expect(result.status).to.equal(200)
      expect(result.data).to.deep.equal({ exerciseId: systemExercise.id, isFavorite: true })
      expect(await isFavoriteInSnapshot(systemExercise.id)).to.equal(true)
    })

    it('should keep the favorite per user', async () => {
      server.setAuth('standard')
      const isFavorite = await isFavoriteInSnapshot(systemExercise.id)
      server.setAuth('admin')
      expect(isFavorite).to.equal(false)
    })

    it('should accept marking a favorite again', async () => {
      const result = await PUT(`/exercises/${systemExercise.id}/favorite`, { isFavorite: true })
      expect(result.status).to.equal(200)
      expect(await isFavoriteInSnapshot(systemExercise.id)).to.equal(true)
    })

    it('should remove the favorite and accept removing it again', async () => {
      const first = await PUT(`/exercises/${systemExercise.id}/favorite`, { isFavorite: false })
      expect(first.status).to.equal(200)
      expect(first.data).to.deep.equal({ exerciseId: systemExercise.id, isFavorite: false })
      const second = await PUT(`/exercises/${systemExercise.id}/favorite`, { isFavorite: false })
      expect(second.status).to.equal(200)
      expect(await isFavoriteInSnapshot(systemExercise.id)).to.equal(false)
    })

    it('should return 404 for a foreign exercise', async () => {
      const result = await PUT(`/exercises/${foreignExerciseId}/favorite`, { isFavorite: true })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 404 for non-existent exercise', async () => {
      const result = await PUT('/exercises/non-existent-id/favorite', { isFavorite: true })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should require isFavorite', async () => {
      const result = await PUT(`/exercises/${systemExercise.id}/favorite`, {})
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ isFavorite: 'REQUIRED' })
    })
  })

  describe('PUT /exercises/:id/execution-feedback', () => {
    const feedbackInSnapshot = async (id) => {
      const snapshot = await loadSnapshot()
      return snapshot.find(exercise => exercise.id === id).executionFeedback
    }

    it('should return null as feedback before the user gave one', async () => {
      expect(await feedbackInSnapshot(systemExercise.id)).to.equal(null)
    })

    it('should store the feedback on a system exercise', async () => {
      const result = await PUT(`/exercises/${systemExercise.id}/execution-feedback`, { feedback: 'POSITIVE' })
      expect(result.status).to.equal(200)
      expect(result.data).to.deep.equal({ exerciseId: systemExercise.id, feedback: 'POSITIVE' })
      expect(await feedbackInSnapshot(systemExercise.id)).to.equal('POSITIVE')
    })

    it('should accept the same feedback again and overwrite it with another value', async () => {
      const resend = await PUT(`/exercises/${systemExercise.id}/execution-feedback`, { feedback: 'POSITIVE' })
      expect(resend.status).to.equal(200)
      const changed = await PUT(`/exercises/${systemExercise.id}/execution-feedback`, { feedback: 'NEGATIVE' })
      expect(changed.status).to.equal(200)
      expect(await feedbackInSnapshot(systemExercise.id)).to.equal('NEGATIVE')
    })

    it('should store the feedback on an own exercise', async () => {
      const result = await PUT(`/exercises/${createdExerciseId}/execution-feedback`, { feedback: 'NEGATIVE' })
      expect(result.status).to.equal(200)
      expect(await feedbackInSnapshot(createdExerciseId)).to.equal('NEGATIVE')
    })

    it('should keep the feedback per user', async () => {
      server.setAuth('standard')
      const feedback = await feedbackInSnapshot(systemExercise.id)
      server.setAuth('admin')
      expect(feedback).to.equal(null)
    })

    it('should reject an unknown feedback value with INVALID_OPTION', async () => {
      const result = await PUT(`/exercises/${systemExercise.id}/execution-feedback`, { feedback: 'GREAT' })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ feedback: 'INVALID_OPTION' })
    })

    it('should require feedback', async () => {
      const result = await PUT(`/exercises/${systemExercise.id}/execution-feedback`, {})
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ feedback: 'REQUIRED' })
    })

    it('should return 404 for a foreign exercise', async () => {
      const result = await PUT(`/exercises/${foreignExerciseId}/execution-feedback`, { feedback: 'POSITIVE' })
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('POST /exercises/:id/notes', () => {
    const notesInSnapshot = async (id) => {
      const snapshot = await loadSnapshot()
      return snapshot.find(exercise => exercise.id === id).notes
    }

    it('should create a note with the device id and createdAt', async () => {
      const body = noteBody()
      const result = await POST(`/exercises/${systemExercise.id}/notes`, body)
      expect(result.status).to.equal(201)
      expect(result.data).to.have.all.keys(NOTE_KEYS)
      expect(result.data).to.include({ id: body.id, exerciseId: systemExercise.id, note: body.note, createdAt: body.createdAt })
    })

    it('should list the notes of the user newest first in the snapshot', async () => {
      const newer = noteBody({ note: 'Slower descent', createdAt: '2026-12-05T10:00:00.000Z' })
      await POST(`/exercises/${systemExercise.id}/notes`, newer)
      const notes = await notesInSnapshot(systemExercise.id)
      expect(notes.map(note => note.note)).to.deep.equal(['Slower descent', 'Keep elbows tucked'])
      notes.forEach(note => expect(note).to.have.all.keys(NOTE_KEYS))
    })

    it('should not show the notes to another user', async () => {
      server.setAuth('standard')
      const notes = await notesInSnapshot(systemExercise.id)
      server.setAuth('admin')
      expect(notes).to.deep.equal([])
    })

    it('should return the stored note for a resend of the same id', async () => {
      const body = noteBody()
      await POST(`/exercises/${systemExercise.id}/notes`, body)
      const result = await POST(`/exercises/${systemExercise.id}/notes`, { ...body, note: 'Changed On Resend' })
      expect(result.status).to.equal(200)
      expect(result.data).to.include({ id: body.id, note: body.note })
    })

    it('should return 409 CONFLICT for a note id on another exercise', async () => {
      const body = noteBody()
      await POST(`/exercises/${systemExercise.id}/notes`, body)
      const result = await POST(`/exercises/${createdExerciseId}/notes`, body)
      expectApiError(result, 409, 'CONFLICT')
    })

    it('should return 409 CONFLICT for a note id of another user', async () => {
      const body = noteBody()
      await POST(`/exercises/${systemExercise.id}/notes`, body)
      server.setAuth('standard')
      const result = await POST(`/exercises/${systemExercise.id}/notes`, body)
      server.setAuth('admin')
      expectApiError(result, 409, 'CONFLICT')
    })

    it('should reject a note that is empty after trim', async () => {
      const result = await POST(`/exercises/${systemExercise.id}/notes`, noteBody({ note: '   ' }))
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ note: 'REQUIRED' })
    })

    it('should require id, note and createdAt and validate their types', async () => {
      const missing = await POST(`/exercises/${systemExercise.id}/notes`, {})
      expect(missing.data.fieldErrors).to.deep.equal({ id: 'REQUIRED', note: 'REQUIRED', createdAt: 'REQUIRED' })
      const invalid = await POST(`/exercises/${systemExercise.id}/notes`, noteBody({ id: 'not-a-uuid', createdAt: 'yesterday' }))
      expectApiError(invalid, 422, 'VALIDATION_FAILED')
      expect(invalid.data.fieldErrors).to.deep.equal({ id: 'INVALID_TYPE', createdAt: 'INVALID_TYPE' })
    })

    it('should return 404 for a foreign exercise', async () => {
      const result = await POST(`/exercises/${foreignExerciseId}/notes`, noteBody())
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('PATCH and DELETE /exercises/:id/notes/:noteId', () => {
    let note

    before(async () => {
      note = (await POST(`/exercises/${createdExerciseId}/notes`, noteBody())).data
    })

    it('should update the note and return the record', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}/notes/${note.id}`, { note: 'Updated note' })
      expect(result.status).to.equal(200)
      expect(result.data).to.have.all.keys(NOTE_KEYS)
      expect(result.data).to.include({ id: note.id, note: 'Updated note', createdAt: note.createdAt })
    })

    it('should reject a note that is empty after trim', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}/notes/${note.id}`, { note: ' ' })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ note: 'REQUIRED' })
    })

    it('should return 404 for a note of another exercise', async () => {
      const patch = await PATCH(`/exercises/${systemExercise.id}/notes/${note.id}`, { note: 'Wrong exercise' })
      expectApiError(patch, 404, 'NOT_FOUND')
      const remove = await DELETE(`/exercises/${systemExercise.id}/notes/${note.id}`)
      expectApiError(remove, 404, 'NOT_FOUND')
    })

    it('should return 404 for a note of another user', async () => {
      server.setAuth('standard')
      const patch = await PATCH(`/exercises/${createdExerciseId}/notes/${note.id}`, { note: 'Foreign change' })
      const remove = await DELETE(`/exercises/${createdExerciseId}/notes/${note.id}`)
      server.setAuth('admin')
      expectApiError(patch, 404, 'NOT_FOUND')
      expectApiError(remove, 404, 'NOT_FOUND')
    })

    it('should delete the note and return 404 afterwards', async () => {
      const result = await DELETE(`/exercises/${createdExerciseId}/notes/${note.id}`)
      expect(result.status).to.equal(204)
      const snapshot = await loadSnapshot()
      expect(snapshot.find(exercise => exercise.id === createdExerciseId).notes.map(stored => stored.id)).to.not.include(note.id)
      const again = await DELETE(`/exercises/${createdExerciseId}/notes/${note.id}`)
      expectApiError(again, 404, 'NOT_FOUND')
      const patch = await PATCH(`/exercises/${createdExerciseId}/notes/${note.id}`, { note: 'Too late' })
      expectApiError(patch, 404, 'NOT_FOUND')
    })
  })

  describe('DELETE /exercises/:id', () => {
    it('should return 409 EXERCISE_IN_USE for an exercise used in a plan', async () => {
      const exercise = await POST('/exercises', exerciseBody({ name: 'Planned Exercise' }))
      const plan = await POST('/plans', planBody('Exercise In Use Plan'))
      const planExercise = await POST(`/plans/${plan.data.id}/exercises`, planExerciseBody(exercise.data.id))
      expect(planExercise.status).to.equal(201)

      const result = await DELETE(`/exercises/${exercise.data.id}`)
      expectApiError(result, 409, 'EXERCISE_IN_USE')
    })

    it('should return 409 EXERCISE_IN_USE for an exercise with workout history but no plan', async () => {
      const exercise = await POST('/exercises', exerciseBody({ name: 'Trained Exercise' }))
      const workout = await POST('/workouts', {
        id: randomUUID(),
        planName: 'Workout History Plan',
        startedAt: new Date().toISOString(),
        sets: [{ id: randomUUID(), exerciseId: exercise.data.id, setNumber: 1, sortOrder: 0, targetMinReps: 8, targetMaxReps: 12, restSeconds: 90 }],
        exercises: []
      })
      expect(workout.status).to.equal(201)

      const result = await DELETE(`/exercises/${exercise.data.id}`)
      expectApiError(result, 409, 'EXERCISE_IN_USE')
    })

    it('should return 409 EXERCISE_IN_USE for an exercise that is only a workout exercise', async () => {
      const exercise = await POST('/exercises', exerciseBody({ name: 'Warmed Up Exercise' }))
      const workout = await POST('/workouts', {
        id: randomUUID(),
        planName: 'Warmup Only Plan',
        startedAt: new Date().toISOString(),
        sets: [],
        exercises: [{ id: randomUUID(), exerciseId: exercise.data.id, warmupRestSeconds: 90 }]
      })
      expect(workout.status).to.equal(201)

      const result = await DELETE(`/exercises/${exercise.data.id}`)
      expectApiError(result, 409, 'EXERCISE_IN_USE')
    })

    it('should return 403 when deleting system exercise', async () => {
      const result = await DELETE(`/exercises/${systemExercise.id}`)
      expectApiError(result, 403, 'FORBIDDEN')
    })

    it('should return 403 when deleting a foreign exercise', async () => {
      const result = await DELETE(`/exercises/${foreignExerciseId}`)
      expectApiError(result, 403, 'FORBIDDEN')
    })

    it('should delete own exercise and remove it from the snapshot', async () => {
      const result = await DELETE(`/exercises/${createdExerciseId}`)
      expect(result.status).to.equal(204)
      const snapshot = await loadSnapshot()
      expect(snapshot.map(exercise => exercise.id)).to.not.include(createdExerciseId)
    })

    it('should delete notes and feedback together with the exercise', async () => {
      const exercise = await POST('/exercises', exerciseBody({ name: 'Annotated Exercise' }))
      const note = noteBody()
      expect((await POST(`/exercises/${exercise.data.id}/notes`, note)).status).to.equal(201)
      expect((await PUT(`/exercises/${exercise.data.id}/execution-feedback`, { feedback: 'POSITIVE' })).status).to.equal(200)

      const result = await DELETE(`/exercises/${exercise.data.id}`)
      expect(result.status).to.equal(204)
      // Ids are free again only if the rows were deleted with the exercise
      const reused = await POST(`/exercises/${systemExercise.id}/notes`, note)
      expect(reused.status).to.equal(201)
      const recreated = await POST('/exercises', exerciseBody({ id: exercise.data.id }))
      expect(recreated.status).to.equal(201)
      expect(recreated.data).to.include({ executionFeedback: null })
      expect(recreated.data.notes).to.deep.equal([])
    })

    it('should return 404 for non-existent exercise', async () => {
      const result = await DELETE(`/exercises/${createdExerciseId}`)
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })
})
