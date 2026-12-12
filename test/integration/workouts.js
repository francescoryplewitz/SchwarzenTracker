const { randomUUID } = require('crypto')
const { GET, POST, PATCH, DELETE } = server.httpOperations()

const RECORD_KEYS = [
  'id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt',
  'totalPausedMs', 'updatedAt', 'sets'
]
const SET_RECORD_KEYS = [
  'id', 'workoutId', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps',
  'targetWeight', 'targetMinReps', 'targetMaxReps', 'restSeconds', 'completedAt', 'updatedAt'
]

const expectApiError = (result, status, code) => {
  expect(result.status).to.equal(status)
  expect(result.data.code).to.equal(code)
}

const expectFieldErrors = (result, fieldErrors) => {
  expectApiError(result, 422, 'VALIDATION_FAILED')
  expect(result.data.fieldErrors).to.deep.equal(fieldErrors)
}

const setBody = (exerciseId, overrides = {}) => ({
  id: randomUUID(),
  exerciseId,
  setNumber: 1,
  sortOrder: 0,
  targetMinReps: 8,
  targetMaxReps: 12,
  restSeconds: 90,
  ...overrides
})

const workoutBody = (sets, overrides = {}) => ({
  id: randomUUID(),
  planId: null,
  planName: 'Test Plan',
  dayType: null,
  startedAt: '2026-12-10T08:00:00.000Z',
  sets,
  ...overrides
})

const loadSnapshot = async () => {
  const result = await GET('/workouts/snapshot')
  expect(result.status).to.equal(200)
  return result.data
}

describe('Workout endpoints', () => {
  let exerciseId
  let systemExerciseId
  let foreignExerciseId
  let foreignPlanId
  let foreignWorkoutId
  let planId
  let planExerciseId
  let workout

  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    // The standard user owns the foreign exercise, plan and workout, all other steps run as admin
    await server.setAuth('standard')
    foreignExerciseId = (await POST('/exercises', { id: randomUUID(), name: 'Foreign Exercise', category: 'COMPOUND' })).data.id
    foreignPlanId = (await POST('/plans', { id: randomUUID(), name: 'Foreign Plan' })).data.id
    const foreignWorkout = await POST('/workouts', workoutBody([setBody(foreignExerciseId)]))
    expect(foreignWorkout.status).to.equal(201)
    foreignWorkoutId = foreignWorkout.data.id
    await server.setAuth('admin')
    exerciseId = (await POST('/exercises', { id: randomUUID(), name: 'Own Exercise', category: 'COMPOUND' })).data.id
    systemExerciseId = (await GET('/exercises/snapshot')).data.find(exercise => exercise.isSystem).id
    planId = (await POST('/plans', { id: randomUUID(), name: 'Own Plan' })).data.id
    planExerciseId = (await POST(`/plans/${planId}/exercises`, { id: randomUUID(), exerciseId, sortOrder: 0 })).data.id
  })

  describe('POST /workouts', () => {
    it('should create a workout with its sets sorted by sortOrder', async () => {
      const body = workoutBody([
        setBody(exerciseId, { planExerciseId, setNumber: 2, sortOrder: 1, weight: 0, reps: 0 }),
        setBody(exerciseId, { planExerciseId, sortOrder: 0, targetWeight: 42.5 }),
        setBody(systemExerciseId, { setNumber: 1, sortOrder: 2, restSeconds: 0 })
      ], { planId, planName: 'Own Plan', dayType: 'A', totalPausedMs: 0 })
      const result = await POST('/workouts', body)
      expect(result.status).to.equal(201)
      expect(result.data).to.have.all.keys(RECORD_KEYS)
      expect(result.data).to.include({
        id: body.id, planId, planName: 'Own Plan', dayType: 'A', status: 'IN_PROGRESS',
        startedAt: body.startedAt, completedAt: null, pausedAt: null, totalPausedMs: 0
      })
      result.data.sets.forEach(set => expect(set).to.have.all.keys(SET_RECORD_KEYS))
      expect(result.data.sets.map(set => set.id)).to.deep.equal([body.sets[1].id, body.sets[0].id, body.sets[2].id])
      expect(result.data.sets[0]).to.include({ workoutId: body.id, planExerciseId, targetWeight: 42.5, weight: null, reps: null, completedAt: null })
      expect(result.data.sets[1]).to.include({ weight: 0, reps: 0 })
      expect(result.data.sets[2]).to.include({ planExerciseId: null, restSeconds: 0 })
      workout = result.data
    })

    it('should return the stored record for a resend and ignore the body', async () => {
      const result = await POST('/workouts', workoutBody([], { id: workout.id, planName: 'Changed' }))
      expect(result.status).to.equal(200)
      expect(result.data).to.deep.equal(workout)
    })

    it('should allow a second running workout', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId)]))
      expect(result.status).to.equal(201)
      expect(result.data.status).to.equal('IN_PROGRESS')
    })

    it('should store a finished workout with device timestamps', async () => {
      const body = workoutBody([setBody(exerciseId, { weight: 50, reps: 10, completedAt: '2026-12-10T08:05:00.000Z' })], {
        status: 'COMPLETED', completedAt: '2026-12-10T09:00:00.000Z', totalPausedMs: 60000
      })
      const result = await POST('/workouts', body)
      expect(result.status).to.equal(201)
      expect(result.data).to.include({ status: 'COMPLETED', completedAt: body.completedAt, totalPausedMs: 60000 })
      expect(result.data.sets[0].completedAt).to.equal(body.sets[0].completedAt)
    })

    it('should return 409 CONFLICT for a workout id of another user', async () => {
      const result = await POST('/workouts', workoutBody([], { id: foreignWorkoutId }))
      expectApiError(result, 409, 'CONFLICT')
    })

    it('should return 409 CONFLICT for a set id that already exists', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId, { id: workout.sets[0].id })]))
      expectApiError(result, 409, 'CONFLICT')
    })

    it('should reject duplicate set ids', async () => {
      const set = setBody(exerciseId)
      const result = await POST('/workouts', workoutBody([set, { ...set, sortOrder: 1 }]))
      expectFieldErrors(result, { sets: 'DUPLICATE_VALUE' })
    })

    it('should reject a set with an exercise that is not visible', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId), setBody(foreignExerciseId)]))
      expectFieldErrors(result, { sets: 'INVALID_OPTION' })
    })

    it('should reject a plan that is not visible', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId)], { planId: foreignPlanId }))
      expectFieldErrors(result, { planId: 'INVALID_OPTION' })
    })

    it('should accept a system plan', async () => {
      const systemPlanId = (await GET('/plans/snapshot')).data.find(plan => plan.isSystem).id
      const result = await POST('/workouts', workoutBody([setBody(exerciseId)], { planId: systemPlanId }))
      expect(result.status).to.equal(201)
      expect(result.data.planId).to.equal(systemPlanId)
    })

    it('should store null for a deleted plan and a plan exercise of another plan', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId, { planExerciseId })], { planId: randomUUID() }))
      expect(result.status).to.equal(201)
      expect(result.data.planId).to.equal(null)
      expect(result.data.sets[0].planExerciseId).to.equal(null)
    })

    it('should store null for a removed plan exercise', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId, { planExerciseId: randomUUID() })], { planId }))
      expect(result.status).to.equal(201)
      expect(result.data.planId).to.equal(planId)
      expect(result.data.sets[0].planExerciseId).to.equal(null)
    })

    it('should require id, planName, startedAt and sets', async () => {
      const result = await POST('/workouts', { planName: '' })
      expectFieldErrors(result, { id: 'REQUIRED', planName: 'TOO_SHORT', startedAt: 'REQUIRED', sets: 'REQUIRED' })
    })

    it('should reject invalid workout fields', async () => {
      const result = await POST('/workouts', workoutBody([], {
        id: 'not-a-uuid', status: 'DONE', dayType: 'C', startedAt: 'yesterday'
      }))
      expectFieldErrors(result, { id: 'INVALID_TYPE', status: 'INVALID_OPTION', dayType: 'INVALID_OPTION', startedAt: 'INVALID_TYPE' })
    })

    it('should reject a fractional paused time and null for not null fields', async () => {
      const fractional = await POST('/workouts', workoutBody([], { totalPausedMs: 1.5 }))
      expectFieldErrors(fractional, { totalPausedMs: 'OUT_OF_RANGE' })
      const nulls = await POST('/workouts', workoutBody([], { status: null, totalPausedMs: null }))
      expectFieldErrors(nulls, { status: 'INVALID_TYPE', totalPausedMs: 'INVALID_TYPE' })
    })

    it('should reject set values out of range', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId, { weight: 500.5, reps: 101, restSeconds: 601, setNumber: 0 })]))
      expectFieldErrors(result, {
        'sets[0].weight': 'OUT_OF_RANGE',
        'sets[0].reps': 'OUT_OF_RANGE',
        'sets[0].restSeconds': 'OUT_OF_RANGE',
        'sets[0].setNumber': 'OUT_OF_RANGE'
      })
      const steps = await POST('/workouts', workoutBody([setBody(exerciseId, { weight: 2.25, reps: 1.5, targetMinReps: 12, targetMaxReps: 8 })]))
      expectFieldErrors(steps, {
        'sets[0].weight': 'OUT_OF_RANGE',
        'sets[0].reps': 'OUT_OF_RANGE',
        'sets[0].targetMinReps': 'OUT_OF_RANGE'
      })
    })

    it('should require the set fields', async () => {
      const result = await POST('/workouts', workoutBody([{}]))
      expectFieldErrors(result, {
        'sets[0].id': 'REQUIRED',
        'sets[0].exerciseId': 'REQUIRED',
        'sets[0].setNumber': 'REQUIRED',
        'sets[0].sortOrder': 'REQUIRED',
        'sets[0].targetMinReps': 'REQUIRED',
        'sets[0].targetMaxReps': 'REQUIRED',
        'sets[0].restSeconds': 'REQUIRED'
      })
    })
  })

  describe('GET /workouts/snapshot', () => {
    it('should return only own workouts with their sets', async () => {
      const snapshot = await loadSnapshot()
      expect(snapshot.map(item => item.id)).to.include(workout.id).and.not.include(foreignWorkoutId)
      snapshot.forEach(item => expect(item).to.have.all.keys(RECORD_KEYS))
      expect(snapshot.find(item => item.id === workout.id)).to.deep.equal(workout)
    })
  })

  describe('PATCH /workouts/:id', () => {
    it('should update the given fields only', async () => {
      const result = await PATCH(`/workouts/${workout.id}`, { status: 'PAUSED', pausedAt: '2026-12-10T08:30:00.000Z' })
      expect(result.status).to.equal(200)
      expect(result.data).to.have.all.keys(RECORD_KEYS)
      expect(result.data).to.include({ status: 'PAUSED', pausedAt: '2026-12-10T08:30:00.000Z', totalPausedMs: 0, planName: 'Own Plan' })
      expect(result.data.sets).to.have.length(3)
    })

    it('should accept null for timestamps', async () => {
      const result = await PATCH(`/workouts/${workout.id}`, { status: 'IN_PROGRESS', pausedAt: null, totalPausedMs: 120000 })
      expect(result.status).to.equal(200)
      expect(result.data).to.include({ status: 'IN_PROGRESS', pausedAt: null, totalPausedMs: 120000 })
    })

    it('should reject invalid values', async () => {
      const result = await PATCH(`/workouts/${workout.id}`, { status: 'DONE', completedAt: 'tomorrow', totalPausedMs: -1 })
      expectFieldErrors(result, { status: 'INVALID_OPTION', completedAt: 'INVALID_TYPE', totalPausedMs: 'OUT_OF_RANGE' })
    })

    it('should return 404 for a workout of another user', async () => {
      const result = await PATCH(`/workouts/${foreignWorkoutId}`, { status: 'ABANDONED' })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 404 for an unknown workout', async () => {
      const result = await PATCH(`/workouts/${randomUUID()}`, { status: 'ABANDONED' })
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('PATCH /workouts/:id/sets/:setId', () => {
    it('should update the given set fields', async () => {
      const setId = workout.sets[0].id
      const result = await PATCH(`/workouts/${workout.id}/sets/${setId}`, { weight: 52.5, reps: 0, completedAt: '2026-12-10T08:10:00.000Z' })
      expect(result.status).to.equal(200)
      expect(result.data).to.have.all.keys(SET_RECORD_KEYS)
      expect(result.data).to.include({ id: setId, workoutId: workout.id, weight: 52.5, reps: 0, completedAt: '2026-12-10T08:10:00.000Z', targetWeight: 42.5 })
    })

    it('should accept null to reset values', async () => {
      const result = await PATCH(`/workouts/${workout.id}/sets/${workout.sets[0].id}`, { weight: null, reps: null, completedAt: null })
      expect(result.status).to.equal(200)
      expect(result.data).to.include({ weight: null, reps: null, completedAt: null })
    })

    it('should reject values out of range', async () => {
      const result = await PATCH(`/workouts/${workout.id}/sets/${workout.sets[0].id}`, { weight: -0.5, reps: 101 })
      expectFieldErrors(result, { weight: 'OUT_OF_RANGE', reps: 'OUT_OF_RANGE' })
      const steps = await PATCH(`/workouts/${workout.id}/sets/${workout.sets[0].id}`, { weight: 10.3, reps: 2.5 })
      expectFieldErrors(steps, { weight: 'OUT_OF_RANGE', reps: 'OUT_OF_RANGE' })
    })

    it('should return 404 for a set of another workout', async () => {
      const other = (await loadSnapshot()).find(item => item.id !== workout.id)
      const result = await PATCH(`/workouts/${workout.id}/sets/${other.sets[0].id}`, { reps: 5 })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 404 for a set of a foreign workout', async () => {
      await server.setAuth('standard')
      const foreignSetId = (await loadSnapshot())[0].sets[0].id
      await server.setAuth('admin')
      const result = await PATCH(`/workouts/${foreignWorkoutId}/sets/${foreignSetId}`, { reps: 5 })
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('Statistics', () => {
    it('should not count open sets of a completed workout', async () => {
      const ownExerciseId = (await POST('/exercises', { id: randomUUID(), name: 'Stats Exercise', category: 'COMPOUND' })).data.id
      const completedAt = new Date().toISOString()
      const result = await POST('/workouts', workoutBody([
        setBody(ownExerciseId, { weight: 50, reps: 10, completedAt }),
        setBody(ownExerciseId, { setNumber: 2, sortOrder: 1, weight: 100, reps: 10 })
      ], { status: 'COMPLETED', startedAt: completedAt, completedAt }))
      expect(result.status).to.equal(201)

      const trend = await GET(`/stats/exercise-trend?exerciseId=${ownExerciseId}`)
      expect(trend.status).to.equal(200)
      expect(trend.data.selectedExerciseId).to.equal(ownExerciseId)
      expect(trend.data.points).to.have.length(1)
      expect(trend.data.points[0]).to.include({ topSetWeight: 50, topSetReps: 10 })
    })
  })

  describe('DELETE /workouts/:id', () => {
    it('should return 404 for a workout of another user', async () => {
      const result = await DELETE(`/workouts/${foreignWorkoutId}`)
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should delete the workout with its sets', async () => {
      const result = await DELETE(`/workouts/${workout.id}`)
      expect(result.status).to.equal(204)
      expect((await loadSnapshot()).map(item => item.id)).to.not.include(workout.id)
    })

    it('should return 404 for a deleted workout', async () => {
      const result = await DELETE(`/workouts/${workout.id}`)
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })
})
