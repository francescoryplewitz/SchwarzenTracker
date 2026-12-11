const { randomUUID } = require('crypto')
const { systemExercises } = require('../../srv/data/seed/exercises')
const { GET, POST, PATCH, PUT, DELETE } = server.httpOperations()

const RECORD_KEYS = [
  'id', 'name', 'description', 'muscleGroups', 'category', 'equipment', 'videoUrl',
  'recommendedRestSeconds', 'isSystem', 'forkedFromId', 'createdById', 'isFavorite', 'updatedAt'
]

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
    await server.setAuth('standard')
    const foreign = await POST('/exercises', exerciseBody({ name: 'Foreign Exercise' }))
    expect(foreign.status).to.equal(201)
    foreignExerciseId = foreign.data.id
    await server.setAuth('admin')
    systemExercise = (await loadSnapshot()).find(exercise => exercise.isSystem)
  })

  describe('Authorization', () => {
    after(async () => {
      await server.setAuth('admin')
    })

    it('should return 401 AUTHENTICATION_REQUIRED for the snapshot without user', async () => {
      // Dev auth resolves no user for an unknown user id
      await POST('/dev/config', { userId: 999999, roles: ['user'] })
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
      expect(result.data).to.include({ id: body.id, name: 'Test Exercise', isSystem: false, isFavorite: false, forkedFromId: null, createdById: 2 })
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

    it('should return system exercises in English for an English user', async () => {
      const snapshot = await loadSnapshot()
      const names = snapshot.map(exercise => exercise.name)
      expect(names).to.include('Incline barbell bench press')
    })

    it('should translate system exercises but not own exercises for a German user', async () => {
      await PATCH('/user/locale', { locale: 'de' })
      const snapshot = await loadSnapshot()
      const incline = snapshot.find(exercise => exercise.name === 'Schrägbankdrücken (Langhantel)')
      expect(incline.description).to.match(/^1\. Lege die Hantel/)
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

    it('should store duplicate muscle groups once', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}`, { muscleGroups: ['BACK', 'BACK'] })
      expect(result.status).to.equal(200)
      expect(result.data.muscleGroups).to.deep.equal(['BACK'])
    })

    it('should reject null for not nullable fields', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}`, { name: null, description: null, category: null, muscleGroups: null })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({
        name: 'INVALID_TYPE', description: 'INVALID_TYPE', category: 'INVALID_TYPE', muscleGroups: 'INVALID_TYPE'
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
      await server.setAuth('standard')
      const isFavorite = await isFavoriteInSnapshot(systemExercise.id)
      await server.setAuth('admin')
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

  describe('Exercise note history', () => {
    let createdNoteId

    it('should create a note history entry', async () => {
      const result = await POST(`/exercises/${createdExerciseId}/note`, {
        note: 'Keep elbows tucked'
      })
      expect(result.status).to.equal(201)
      expect(result.data.exerciseId).to.equal(createdExerciseId)
      expect(result.data.latestNote).to.equal('Keep elbows tucked')
      expect(result.data.latestNoteCreatedAt).to.exist
      expect(result.data.note).to.have.property('id')
      createdNoteId = result.data.note.id
    })

    it('should create an additional history entry', async () => {
      const first = await POST(`/exercises/${createdExerciseId}/note`, {
        note: 'Initial note'
      })
      expect(first.status).to.equal(201)

      const result = await POST(`/exercises/${createdExerciseId}/note`, {
        note: 'Updated note'
      })
      expect(result.status).to.equal(201)
      expect(result.data.latestNote).to.equal('Updated note')
    })

    it('should load note history in descending order', async () => {
      await POST(`/exercises/${createdExerciseId}/note`, {
        note: 'First history note'
      })

      await POST(`/exercises/${createdExerciseId}/note`, {
        note: 'Second history note'
      })

      const result = await GET(`/exercises/${createdExerciseId}/note-history`)
      expect(result.status).to.equal(200)
      expect(result.data.exerciseId).to.equal(createdExerciseId)
      expect(result.data.notes).to.be.an('array')
      expect(result.data.notes.length).to.be.greaterThan(1)
      expect(new Date(result.data.notes[0].createdAt).getTime()).to.be.at.least(new Date(result.data.notes[1].createdAt).getTime())
    })

    it('should update an older history entry without changing the latest note', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}/note/${createdNoteId}`, {
        note: 'Refined technique note'
      })

      expect(result.status).to.equal(200)
      expect(result.data.note.id).to.equal(createdNoteId)
      expect(result.data.note.note).to.equal('Refined technique note')
      expect(result.data.latestNote).to.equal(null)
      expect(result.data.latestNoteCreatedAt).to.equal(null)
    })

    it('should update the latest history entry and return its timestamp', async () => {
      const history = await GET(`/exercises/${createdExerciseId}/note-history`)
      const latestNoteId = history.data.notes[0].id

      const result = await PATCH(`/exercises/${createdExerciseId}/note/${latestNoteId}`, {
        note: 'Refined latest note'
      })

      expect(result.status).to.equal(200)
      expect(result.data.latestNote).to.equal('Refined latest note')
      expect(result.data.latestNoteCreatedAt).to.exist
    })

    it('should reject a blank note', async () => {
      const result = await POST(`/exercises/${createdExerciseId}/note`, {
        note: '   '
      })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ note: 'REQUIRED' })
    })

    it('should return 404 for a non-existent history entry', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}/note/non-existent-id`, {
        note: 'Missing note'
      })
      expectApiError(result, 404, 'NOT_FOUND')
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
      const plan = await POST('/plans', planBody('Workout History Plan'))
      await POST(`/plans/${plan.data.id}/exercises`, planExerciseBody(exercise.data.id))
      const workout = await POST('/workouts', { planId: plan.data.id })
      expect(workout.status).to.equal(201)
      await PATCH(`/workouts/${workout.data.id}`, { action: 'complete', forceComplete: true })
      const deletedPlan = await DELETE(`/plans/${plan.data.id}`)
      expect(deletedPlan.status).to.equal(204)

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

    it('should return 404 for non-existent exercise', async () => {
      const result = await DELETE(`/exercises/${createdExerciseId}`)
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })
})
