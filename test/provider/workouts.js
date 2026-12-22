const { randomUUID } = require('crypto')
const { workoutRecordMatcher, workoutSetRecordMatcher, workoutExerciseRecordMatcher } = require('./matchers/workouts')
const { validateAgainstMatcher } = require('./matchers/exercises')

const { GET, POST, PATCH, DELETE } = server.httpOperations()

const expectMatch = (data, matcher) => {
  const errors = validateAgainstMatcher(data, matcher)
  expect(errors, `Structure validation failed: ${errors.join(', ')}`).to.be.empty
  expect(Object.keys(data)).to.have.members(Object.keys(matcher))
}

const expectWorkoutRecord = (workout) => {
  expectMatch(workout, workoutRecordMatcher)
  workout.sets.forEach(set => expectMatch(set, workoutSetRecordMatcher))
  workout.exercises.forEach(workoutExercise => expectMatch(workoutExercise, workoutExerciseRecordMatcher))
}

describe('Workout API Contract Tests', () => {
  let workout

  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    server.setAuth('admin')
  })

  describe('POST /workouts', () => {
    it('should return the created workout record', async () => {
      const plan = (await GET('/plans/snapshot')).data.find(item => item.isSystem)
      const planExercise = plan.exercises[0]
      const result = await POST('/workouts', {
        id: randomUUID(),
        planId: plan.id,
        planName: plan.name,
        dayType: 'A',
        startedAt: new Date().toISOString(),
        sets: [{
          id: randomUUID(),
          planExerciseId: planExercise.id,
          exerciseId: planExercise.exerciseId,
          setNumber: 1,
          sortOrder: 0,
          weight: 50,
          reps: 10,
          targetWeight: 50,
          targetMinReps: 8,
          targetMaxReps: 12,
          restSeconds: 90,
          completedAt: new Date().toISOString()
        }],
        exercises: [{ id: randomUUID(), exerciseId: planExercise.exerciseId, warmupRestSeconds: 120 }]
      })
      expect(result.status).to.equal(201)
      expectWorkoutRecord(result.data)
      workout = result.data
    })

    it('should return the stored workout record for a resend', async () => {
      const result = await POST('/workouts', { id: workout.id, planName: 'Resend', startedAt: workout.startedAt, sets: [], exercises: [] })
      expect(result.status).to.equal(200)
      expectWorkoutRecord(result.data)
    })
  })

  describe('GET /workouts/snapshot', () => {
    it('should return workout records with their sets and exercises', async () => {
      const result = await GET('/workouts/snapshot')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array').that.is.not.empty
      expect(result.data[0].sets).to.not.be.empty
      expect(result.data[0].exercises).to.not.be.empty
      result.data.forEach(expectWorkoutRecord)
    })
  })

  describe('PATCH /workouts/:id', () => {
    it('should return the updated workout record', async () => {
      const result = await PATCH(`/workouts/${workout.id}`, { status: 'PAUSED', pausedAt: new Date().toISOString(), totalPausedMs: 1000 })
      expect(result.status).to.equal(200)
      expectWorkoutRecord(result.data)
    })
  })

  describe('PATCH /workouts/:id/sets/:setId', () => {
    it('should return the updated workout set record', async () => {
      const result = await PATCH(`/workouts/${workout.id}/sets/${workout.sets[0].id}`, { weight: null, reps: 8, completedAt: null })
      expect(result.status).to.equal(200)
      expectMatch(result.data, workoutSetRecordMatcher)
    })
  })

  describe('PATCH /workouts/:id/exercises/:workoutExerciseId', () => {
    it('should return the updated workout exercise record', async () => {
      const result = await PATCH(`/workouts/${workout.id}/exercises/${workout.exercises[0].id}`, { warmupCompletedAt: new Date().toISOString() })
      expect(result.status).to.equal(200)
      expectMatch(result.data, workoutExerciseRecordMatcher)
    })
  })

  describe('DELETE /workouts/:id', () => {
    it('should return 204 without body', async () => {
      const result = await DELETE(`/workouts/${workout.id}`)
      expect(result.status).to.equal(204)
    })
  })
})
