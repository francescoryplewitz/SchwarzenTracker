const { randomUUID } = require('crypto')
const {
  exerciseRecordMatcher,
  exerciseFavoriteMatcher,
  apiErrorMatcher,
  validationErrorMatcher,
  validateAgainstMatcher
} = require('./matchers/exercises')

const { GET, POST, PATCH, PUT, DELETE } = server.httpOperations()

const expectMatch = (data, matcher) => {
  const errors = validateAgainstMatcher(data, matcher)
  expect(errors, `Structure validation failed: ${errors.join(', ')}`).to.be.empty
  expect(Object.keys(data)).to.have.members(Object.keys(matcher))
}

describe('Exercise API Contract Tests', () => {
  let createdExerciseId
  let systemExerciseId

  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    await server.setAuth('admin')
    const snapshot = await GET('/exercises/snapshot')
    expect(snapshot.status).to.equal(200)
    systemExerciseId = snapshot.data.find(exercise => exercise.isSystem).id
  })

  describe('GET /exercises/snapshot', () => {
    it('should return exercise records', async () => {
      const result = await GET('/exercises/snapshot')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array').that.is.not.empty
      result.data.forEach(exercise => expectMatch(exercise, exerciseRecordMatcher))
    })
  })

  describe('POST /exercises', () => {
    it('should return the created exercise record', async () => {
      const result = await POST('/exercises', {
        id: randomUUID(),
        name: 'Provider Test Exercise',
        category: 'COMPOUND',
        muscleGroups: ['CHEST', 'TRICEPS'],
        equipment: 'BARBELL',
        recommendedRestSeconds: 90,
        forkedFromId: systemExerciseId
      })
      expect(result.status).to.equal(201)
      expectMatch(result.data, exerciseRecordMatcher)
      createdExerciseId = result.data.id
    })

    it('should return the stored exercise record for a resend', async () => {
      const result = await POST('/exercises', { id: createdExerciseId, name: 'Resend', category: 'COMPOUND' })
      expect(result.status).to.equal(200)
      expectMatch(result.data, exerciseRecordMatcher)
    })
  })

  describe('PATCH /exercises/:id', () => {
    it('should return the updated exercise record', async () => {
      const result = await PATCH(`/exercises/${createdExerciseId}`, { name: 'Updated Provider Test Exercise' })
      expect(result.status).to.equal(200)
      expectMatch(result.data, exerciseRecordMatcher)
    })
  })

  describe('PUT /exercises/:id/favorite', () => {
    it('should return the favorite state', async () => {
      const result = await PUT(`/exercises/${systemExerciseId}/favorite`, { isFavorite: true })
      expect(result.status).to.equal(200)
      expectMatch(result.data, exerciseFavoriteMatcher)
    })
  })

  describe('Error Response Structure', () => {
    it('should return the error contract for EXERCISE_IN_USE', async () => {
      const plan = await POST('/plans', { id: randomUUID(), name: 'Provider Plan' })
      expect(plan.status).to.equal(201)
      const planExercise = await POST(`/plans/${plan.data.id}/exercises`, { id: randomUUID(), exerciseId: createdExerciseId, sortOrder: 0, sets: 3 })
      expect(planExercise.status).to.equal(201)
      const result = await DELETE(`/exercises/${createdExerciseId}`)
      expect(result.status).to.equal(409)
      expectMatch(result.data, apiErrorMatcher)
      expect(result.data.code).to.equal('EXERCISE_IN_USE')
    })

    it('should return the error contract with field errors for an invalid exercise', async () => {
      const result = await POST('/exercises', { id: 'not-a-uuid', name: 'Missing category' })
      expect(result.status).to.equal(422)
      expectMatch(result.data, validationErrorMatcher)
      expect(result.data.code).to.equal('VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ id: 'INVALID_TYPE', category: 'REQUIRED' })
    })
  })
})
