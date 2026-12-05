const { GET, POST, PATCH, DELETE } = server.httpOperations()

const expectApiError = (result, status, code) => {
  expect(result.status).to.equal(status)
  expect(result.data.code).to.equal(code)
}

describe('Exercise endpoints', () => {
  let createdExerciseId
  let systemExerciseId

  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    await server.setAuth('admin')
  })

  describe('Authorization', () => {
    after(async () => {
      await server.setAuth('admin')
    })

    it('should return 401 AUTHENTICATION_REQUIRED for exercise list without user', async () => {
      // Dev auth resolves no user for an unknown user id
      await POST('/dev/config', { userId: 999999, roles: ['user'] })
      const result = await GET('/exercises')
      expectApiError(result, 401, 'AUTHENTICATION_REQUIRED')
    })
  })

  describe('GET /exercises', () => {
    it('should return list of exercises', async () => {
      const result = await GET('/exercises')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array')
      expect(result.data.length).to.be.greaterThan(0)
      // Find a system exercise explicitly
      const systemExercise = result.data.find(ex => ex.isSystem === true)
      expect(systemExercise).to.exist
      systemExerciseId = systemExercise.id
    })

    it('should filter by muscleGroup', async () => {
      const result = await GET('/exercises?muscleGroup=CHEST')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array')
      result.data.forEach(exercise => {
        expect(exercise.muscleGroups).to.include('CHEST')
      })
    })

    it('should filter by equipment', async () => {
      const result = await GET('/exercises?equipment=BARBELL')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array')
      result.data.forEach(exercise => {
        expect(exercise.equipment).to.equal('BARBELL')
      })
    })

    it('should filter by category', async () => {
      const result = await GET('/exercises?category=COMPOUND')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array')
      result.data.forEach(exercise => {
        expect(exercise.category).to.equal('COMPOUND')
      })
    })

    it('should reject invalid enum values in the query', async () => {
      const result = await GET('/exercises?muscleGroup=FOO')
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ muscleGroup: 'INVALID_OPTION' })
    })

    it('should search by name', async () => {
      const result = await GET('/exercises?search=bench')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array')
      expect(result.data.length).to.be.greaterThan(0)
    })

    it('should return count when requested', async () => {
      const result = await GET('/exercises?count=true')
      expect(result.status).to.equal(200)
      expect(parseInt(result.data)).to.be.a('number')
    })

    it('should support pagination with skip', async () => {
      const firstPage = await GET('/exercises?skip=0')
      const secondPage = await GET('/exercises?skip=5')
      expect(firstPage.status).to.equal(200)
      expect(secondPage.status).to.equal(200)
      if (firstPage.data.length > 5 && secondPage.data.length > 0) {
        expect(firstPage.data[0].id).to.not.equal(secondPage.data[0].id)
      }
    })
  })

  describe('GET /exercises/:id', () => {
    it('should return single exercise with details', async () => {
      const result = await GET(`/exercises/${systemExerciseId}`)
      expect(result.status).to.equal(200)
      expect(result.data).to.have.property('id', systemExerciseId)
      expect(result.data).to.have.property('name')
      expect(result.data).to.have.property('description')
      expect(result.data).to.have.property('muscleGroups')
      expect(result.data).to.have.property('category')
    })

    it('should return 404 for non-existent exercise', async () => {
      const result = await GET('/exercises/non-existent-id')
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('POST /exercises', () => {
    it('should create new exercise', async () => {
      const newExercise = {
        name: 'Test Exercise',
        description: 'Test description',
        muscleGroups: ['CHEST', 'TRICEPS'],
        category: 'COMPOUND',
        equipment: 'DUMBBELL'
      }
      const result = await POST('/exercises', newExercise)
      expect(result.status).to.equal(201)
      expect(result.data).to.have.property('id')
      expect(result.data.name).to.equal('Test Exercise')
      expect(result.data.isSystem).to.equal(false)
      createdExerciseId = result.data.id
    })

    it('should require name field', async () => {
      const result = await POST('/exercises', {
        description: 'Test',
        category: 'COMPOUND'
      })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ name: 'REQUIRED' })
    })

    it('should require category field', async () => {
      const result = await POST('/exercises', {
        name: 'Test',
        description: 'Test'
      })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ category: 'REQUIRED' })
    })

    it('should require description field', async () => {
      const result = await POST('/exercises', {
        name: 'Test',
        category: 'COMPOUND'
      })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ description: 'REQUIRED' })
    })

    it('should reject invalid enum values in the body', async () => {
      const result = await POST('/exercises', {
        name: 'Test',
        description: 'Test',
        category: 'FOO',
        muscleGroups: ['CHEST', 'FOO']
      })
      expectApiError(result, 422, 'VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ category: 'INVALID_OPTION', 'muscleGroups[1]': 'INVALID_OPTION' })
    })
  })

  describe('PATCH /exercises/:id', () => {
    it('should update own exercise', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}`, {
        name: 'Updated Exercise Name'
      })
      expect(result.status).to.equal(200)
      expect(result.data.name).to.equal('Updated Exercise Name')
    })

    it('should return 404 for non-existent exercise', async () => {
      const result = await PATCH('/exercises/non-existent-id', {
        name: 'Test'
      })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 403 when editing system exercise', async () => {
      const result = await PATCH(`/exercises/${systemExerciseId}`, {
        name: 'Hacked Name'
      })
      expectApiError(result, 403, 'FORBIDDEN')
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

  describe('POST /exercises/:id/fork', () => {
    it('should fork existing exercise', async () => {
      const result = await POST(`/exercises/${systemExerciseId}/fork`)
      expect(result.status).to.equal(201)
      expect(result.data).to.have.property('id')
      expect(result.data.forkedFromId).to.equal(systemExerciseId)
      expect(result.data.isSystem).to.equal(false)
    })

    it('should return 404 for non-existent exercise', async () => {
      const result = await POST('/exercises/non-existent-id/fork')
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('POST /exercises/:id/variants', () => {
    it('should create variant for existing exercise', async () => {
      // Create own exercise first
      const exerciseResult = await POST('/exercises', {
        name: 'Test Exercise for Variant',
        description: 'Test',
        category: 'COMPOUND',
        muscleGroups: ['CHEST']
      })
      expect(exerciseResult.status).to.equal(201)
      const ownExerciseId = exerciseResult.data.id

      const variant = {
        title: 'Schrägbank Variante',
        description: 'Schrägbank Version'
      }
      const result = await POST(`/exercises/${ownExerciseId}/variants`, variant)
      expect(result.status).to.equal(201)
      expect(result.data.exerciseId).to.equal(ownExerciseId)
    })

    it('should return 404 for non-existent parent exercise', async () => {
      const result = await POST('/exercises/non-existent-id/variants', {
        title: 'Variant'
      })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 403 FORBIDDEN for system exercises', async () => {
      const result = await POST(`/exercises/${systemExerciseId}/variants`, {
        title: 'Variant'
      })
      expectApiError(result, 403, 'FORBIDDEN')
    })
  })

  describe('POST/DELETE /exercises/:id/favorite', () => {
    it('should add exercise to favorites', async () => {
      const result = await POST(`/exercises/${systemExerciseId}/favorite`)
      expect(result.status).to.equal(201)
    })

    it('should not fail when adding already favorited exercise', async () => {
      const result = await POST(`/exercises/${systemExerciseId}/favorite`)
      expect(result.status).to.equal(201)
    })

    it('should show isFavorite in exercise detail', async () => {
      const result = await GET(`/exercises/${systemExerciseId}`)
      expect(result.status).to.equal(200)
      expect(result.data.isFavorite).to.equal(true)
    })

    it('should remove exercise from favorites', async () => {
      const result = await DELETE(`/exercises/${systemExerciseId}/favorite`)
      expect(result.status).to.equal(204)
    })

    it('should return 404 when removing non-existent favorite', async () => {
      const result = await DELETE(`/exercises/${systemExerciseId}/favorite`)
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 404 for non-existent exercise', async () => {
      const result = await POST('/exercises/non-existent-id/favorite')
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('DELETE /exercises/:id', () => {
    it('should return 403 when deleting system exercise', async () => {
      const result = await DELETE(`/exercises/${systemExerciseId}`)
      expectApiError(result, 403, 'FORBIDDEN')
    })

    it('should delete own exercise', async () => {
      const result = await DELETE(`/exercises/${createdExerciseId}`)
      expect(result.status).to.equal(204)
    })

    it('should return 404 after deletion', async () => {
      const result = await GET(`/exercises/${createdExerciseId}`)
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 404 for non-existent exercise', async () => {
      const result = await DELETE('/exercises/non-existent-id')
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })
})
