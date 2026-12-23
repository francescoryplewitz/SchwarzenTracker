const { randomUUID } = require('crypto')
const {
  planRecordMatcher,
  planExerciseRecordMatcher,
  planFavoriteMatcher,
  planExerciseOrderMatcher
} = require('./matchers/plans')
const { validateAgainstMatcher } = require('./matchers/exercises')

const { GET, POST, PATCH, PUT } = server.httpOperations()

const expectMatch = (data, matcher) => {
  const errors = validateAgainstMatcher(data, matcher)
  expect(errors, `Structure validation failed: ${errors.join(', ')}`).to.be.empty
  expect(Object.keys(data)).to.have.members(Object.keys(matcher))
}

const expectPlanRecord = (plan) => {
  expectMatch(plan, planRecordMatcher)
  plan.exercises.forEach(planExercise => expectMatch(planExercise, planExerciseRecordMatcher))
}

describe('Plan API Contract Tests', () => {
  let createdPlanId
  let planExerciseId
  let systemExerciseId

  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    server.setAuth('admin')
    const exercises = await GET('/exercises/snapshot')
    expect(exercises.status).to.equal(200)
    systemExerciseId = exercises.data.find(exercise => exercise.isSystem).id
  })

  describe('GET /plans/snapshot', () => {
    it('should return plan records with their exercises', async () => {
      const result = await GET('/plans/snapshot')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array').that.is.not.empty
      expect(result.data[0].exercises).to.not.be.empty
      result.data.forEach(expectPlanRecord)
    })
  })

  describe('POST /plans', () => {
    it('should return the created plan record', async () => {
      const result = await POST('/plans', {
        id: randomUUID(),
        name: 'Provider Plan',
        description: null,
        exercises: [{ id: randomUUID(), exerciseId: systemExerciseId, sortOrder: 0, targetWeight: 50, restSeconds: 90, warmupRestSeconds: 120, unilateral: true, notes: 'Note' }]
      })
      expect(result.status).to.equal(201)
      expectPlanRecord(result.data)
      createdPlanId = result.data.id
    })

    it('should return the stored plan record for a resend', async () => {
      const result = await POST('/plans', { id: createdPlanId, name: 'Resend' })
      expect(result.status).to.equal(200)
      expectPlanRecord(result.data)
    })
  })

  describe('PATCH /plans/:id', () => {
    it('should return the updated plan record', async () => {
      const result = await PATCH(`/plans/${createdPlanId}`, { name: 'Updated Provider Plan' })
      expect(result.status).to.equal(200)
      expectPlanRecord(result.data)
    })
  })

  describe('POST /plans/:id/exercises', () => {
    it('should return the created plan exercise record', async () => {
      const result = await POST(`/plans/${createdPlanId}/exercises`, { id: randomUUID(), exerciseId: systemExerciseId, sortOrder: 1 })
      expect(result.status).to.equal(201)
      expectMatch(result.data, planExerciseRecordMatcher)
      planExerciseId = result.data.id
    })
  })

  describe('PATCH /plans/:id/exercises/:planExerciseId', () => {
    it('should return the updated plan exercise record', async () => {
      const result = await PATCH(`/plans/${createdPlanId}/exercises/${planExerciseId}`, { sets: 4, dayType: 'A', warmupRestSeconds: null })
      expect(result.status).to.equal(200)
      expectMatch(result.data, planExerciseRecordMatcher)
    })
  })

  describe('PUT /plans/:id/favorite', () => {
    it('should return the favorite state', async () => {
      const result = await PUT(`/plans/${createdPlanId}/favorite`, { isFavorite: true })
      expect(result.status).to.equal(200)
      expectMatch(result.data, planFavoriteMatcher)
    })
  })

  describe('PUT /plans/:id/exercise-order', () => {
    it('should return the stored order', async () => {
      const result = await PUT(`/plans/${createdPlanId}/exercise-order`, { ids: [planExerciseId] })
      expect(result.status).to.equal(200)
      expectMatch(result.data, planExerciseOrderMatcher)
    })
  })
})
