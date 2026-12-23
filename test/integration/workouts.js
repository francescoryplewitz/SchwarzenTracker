const { randomUUID } = require('crypto')
const { GET, POST, PUT, PATCH, DELETE } = server.httpOperations()

const RECORD_KEYS = [
  'id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt',
  'totalPausedMs', 'updatedAt', 'sets', 'exercises'
]
const SET_RECORD_KEYS = [
  'id', 'workoutId', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps',
  'targetWeight', 'targetMinReps', 'targetMaxReps', 'restSeconds', 'completedAt', 'updatedAt',
  'unilateral', 'rightWeight', 'rightReps', 'leftCompletedAt', 'rightCompletedAt'
]

const EXERCISE_RECORD_KEYS = ['id', 'workoutId', 'exerciseId', 'warmupRestSeconds', 'warmupCompletedAt', 'updatedAt']

const expectApiError = (result, status, code) => {
  expect(result.status).to.equal(status)
  expect(result.data.code).to.equal(code)
}

const expectFieldErrors = (result, fieldErrors) => {
  expectApiError(result, 422, 'VALIDATION_FAILED')
  expect(result.data.fieldErrors).to.deep.equal(fieldErrors)
}

const BILATERAL_FIELDS = { unilateral: false, rightWeight: null, rightReps: null, leftCompletedAt: null, rightCompletedAt: null }

const UNILATERAL_FIELDS = {
  unilateral: true,
  weight: 16,
  reps: 8,
  rightWeight: 14.5,
  rightReps: 6,
  leftCompletedAt: '2026-12-10T08:04:00.000Z',
  rightCompletedAt: '2026-12-10T08:05:00.000Z',
  completedAt: '2026-12-10T08:05:00.000Z'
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

const workoutExerciseBody = (exerciseId, overrides = {}) => ({ id: randomUUID(), exerciseId, warmupRestSeconds: 120, ...overrides })

const workoutBody = (sets, overrides = {}) => ({
  id: randomUUID(),
  planId: null,
  planName: 'Test Plan',
  dayType: null,
  startedAt: '2026-12-10T08:00:00.000Z',
  sets,
  exercises: [],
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
    server.setAuth('standard')
    foreignExerciseId = (await POST('/exercises', { id: randomUUID(), name: 'Foreign Exercise', category: 'COMPOUND' })).data.id
    foreignPlanId = (await POST('/plans', { id: randomUUID(), name: 'Foreign Plan' })).data.id
    const foreignWorkout = await POST('/workouts', workoutBody([setBody(foreignExerciseId)], { exercises: [workoutExerciseBody(foreignExerciseId)] }))
    expect(foreignWorkout.status).to.equal(201)
    foreignWorkoutId = foreignWorkout.data.id
    server.setAuth('admin')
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
      ], {
        planId,
        planName: 'Own Plan',
        dayType: 'A',
        totalPausedMs: 0,
        exercises: [workoutExerciseBody(exerciseId), workoutExerciseBody(systemExerciseId, { warmupRestSeconds: 0 })]
      })
      const result = await POST('/workouts', body)
      expect(result.status).to.equal(201)
      expect(result.data).to.have.all.keys(RECORD_KEYS)
      expect(result.data).to.include({
        id: body.id, planId, planName: 'Own Plan', dayType: 'A', status: 'IN_PROGRESS',
        startedAt: body.startedAt, completedAt: null, pausedAt: null, totalPausedMs: 0
      })
      result.data.sets.forEach(set => expect(set).to.have.all.keys(SET_RECORD_KEYS))
      expect(result.data.sets.map(set => set.id)).to.deep.equal([body.sets[1].id, body.sets[0].id, body.sets[2].id])
      expect(result.data.sets[0]).to.include({ workoutId: body.id, planExerciseId, targetWeight: 42.5, weight: null, reps: null, completedAt: null, ...BILATERAL_FIELDS })
      expect(result.data.sets[1]).to.include({ weight: 0, reps: 0 })
      expect(result.data.sets[2]).to.include({ planExerciseId: null, restSeconds: 0 })
      // Workout exercises are sorted by id
      result.data.exercises.forEach(workoutExercise => expect(workoutExercise).to.have.all.keys(EXERCISE_RECORD_KEYS))
      expect(result.data.exercises.map(workoutExercise => workoutExercise.id)).to.deep.equal(body.exercises.map(workoutExercise => workoutExercise.id).sort())
      expect(result.data.exercises.find(workoutExercise => workoutExercise.id === body.exercises[0].id)).to.include({
        workoutId: body.id, exerciseId, warmupRestSeconds: 120, warmupCompletedAt: null
      })
      expect(result.data.exercises.find(workoutExercise => workoutExercise.id === body.exercises[1].id)).to.include({
        exerciseId: systemExerciseId, warmupRestSeconds: 0
      })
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

    it('should store unilateral sets', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId, UNILATERAL_FIELDS)]))
      expect(result.status).to.equal(201)
      expect(result.data.sets[0]).to.include(UNILATERAL_FIELDS)
      expect((await loadSnapshot()).find(item => item.id === result.data.id).sets[0]).to.include(UNILATERAL_FIELDS)
    })

    it('should reject invalid values of the right side', async () => {
      const range = await POST('/workouts', workoutBody([setBody(exerciseId, {
        unilateral: null, rightWeight: 500.5, rightReps: 101, leftCompletedAt: 'now', rightCompletedAt: 'now'
      })]))
      expectFieldErrors(range, {
        'sets[0].unilateral': 'INVALID_TYPE',
        'sets[0].rightWeight': 'OUT_OF_RANGE',
        'sets[0].rightReps': 'OUT_OF_RANGE',
        'sets[0].leftCompletedAt': 'INVALID_TYPE',
        'sets[0].rightCompletedAt': 'INVALID_TYPE'
      })
      const steps = await POST('/workouts', workoutBody([setBody(exerciseId, { rightWeight: 2.25, rightReps: 1.5 })]))
      expectFieldErrors(steps, { 'sets[0].rightWeight': 'OUT_OF_RANGE', 'sets[0].rightReps': 'OUT_OF_RANGE' })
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

    it('should return 409 CONFLICT for a workout exercise id that already exists', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId)], {
        exercises: [workoutExerciseBody(exerciseId, { id: workout.exercises[0].id })]
      }))
      expectApiError(result, 409, 'CONFLICT')
    })

    it('should reject duplicate workout exercise ids', async () => {
      const workoutExercise = workoutExerciseBody(exerciseId)
      const result = await POST('/workouts', workoutBody([], {
        exercises: [workoutExercise, { ...workoutExercise, exerciseId: systemExerciseId }]
      }))
      expectFieldErrors(result, { exercises: 'DUPLICATE_VALUE' })
    })

    it('should reject two workout exercises for the same exercise', async () => {
      const result = await POST('/workouts', workoutBody([], {
        exercises: [workoutExerciseBody(exerciseId), workoutExerciseBody(exerciseId)]
      }))
      expectFieldErrors(result, { exercises: 'DUPLICATE_VALUE' })
    })

    it('should reject a workout exercise with an exercise that is not visible', async () => {
      const result = await POST('/workouts', workoutBody([setBody(exerciseId)], {
        exercises: [workoutExerciseBody(exerciseId), workoutExerciseBody(foreignExerciseId)]
      }))
      expectFieldErrors(result, { exercises: 'INVALID_OPTION' })
    })

    it('should reject a warmup rest out of range or fractional', async () => {
      const range = await POST('/workouts', workoutBody([], {
        exercises: [
          workoutExerciseBody(exerciseId, { warmupRestSeconds: 601 }),
          workoutExerciseBody(systemExerciseId, { warmupRestSeconds: -1 })
        ]
      }))
      expectFieldErrors(range, {
        'exercises[0].warmupRestSeconds': 'OUT_OF_RANGE',
        'exercises[1].warmupRestSeconds': 'OUT_OF_RANGE'
      })
      const step = await POST('/workouts', workoutBody([], { exercises: [workoutExerciseBody(exerciseId, { warmupRestSeconds: 1.5 })] }))
      expectFieldErrors(step, { 'exercises[0].warmupRestSeconds': 'OUT_OF_RANGE' })
    })

    it('should require the workout exercise fields', async () => {
      const result = await POST('/workouts', workoutBody([], { exercises: [{ id: 'not-a-uuid', warmupRestSeconds: null }] }))
      expectFieldErrors(result, {
        'exercises[0].id': 'INVALID_TYPE',
        'exercises[0].exerciseId': 'REQUIRED',
        'exercises[0].warmupRestSeconds': 'REQUIRED'
      })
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

    it('should require id, planName, startedAt, sets and exercises', async () => {
      const result = await POST('/workouts', { planName: '' })
      expectFieldErrors(result, { id: 'REQUIRED', planName: 'TOO_SHORT', startedAt: 'REQUIRED', sets: 'REQUIRED', exercises: 'REQUIRED' })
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
    it('should return only own workouts with their sets and exercises', async () => {
      const snapshot = await loadSnapshot()
      expect(snapshot.map(item => item.id)).to.include(workout.id).and.not.include(foreignWorkoutId)
      snapshot.forEach(item => expect(item).to.have.all.keys(RECORD_KEYS))
      expect(snapshot.find(item => item.id === workout.id)).to.deep.equal(workout)
      expect(snapshot.find(item => item.id === workout.id).exercises).to.have.length(2)
    })
  })

  describe('PATCH /workouts/:id', () => {
    it('should update the given fields only', async () => {
      const result = await PATCH(`/workouts/${workout.id}`, { status: 'PAUSED', pausedAt: '2026-12-10T08:30:00.000Z' })
      expect(result.status).to.equal(200)
      expect(result.data).to.have.all.keys(RECORD_KEYS)
      expect(result.data).to.include({ status: 'PAUSED', pausedAt: '2026-12-10T08:30:00.000Z', totalPausedMs: 0, planName: 'Own Plan' })
      expect(result.data.sets).to.have.length(3)
      expect(result.data.exercises).to.deep.equal(workout.exercises)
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

    it('should complete a unilateral set side by side and reset it', async () => {
      const path = `/workouts/${workout.id}/sets/${workout.sets[0].id}`
      const { leftCompletedAt, rightCompletedAt, completedAt, ...values } = UNILATERAL_FIELDS
      const left = await PATCH(path, { ...values, leftCompletedAt })
      expect(left.status).to.equal(200)
      expect(left.data).to.include({ ...values, leftCompletedAt, rightCompletedAt: null, completedAt: null })
      const right = await PATCH(path, { rightCompletedAt, completedAt })
      expect(right.status).to.equal(200)
      expect(right.data).to.include(UNILATERAL_FIELDS)
      const reset = await PATCH(path, BILATERAL_FIELDS)
      expect(reset.status).to.equal(200)
      expect(reset.data).to.include({ ...BILATERAL_FIELDS, weight: 16, reps: 8 })
    })

    it('should reject invalid values of the right side', async () => {
      const path = `/workouts/${workout.id}/sets/${workout.sets[0].id}`
      const range = await PATCH(path, { unilateral: null, rightWeight: -0.5, rightReps: 101, leftCompletedAt: 'now' })
      expectFieldErrors(range, {
        unilateral: 'INVALID_TYPE', rightWeight: 'OUT_OF_RANGE', rightReps: 'OUT_OF_RANGE', leftCompletedAt: 'INVALID_TYPE'
      })
      const steps = await PATCH(path, { rightWeight: 10.3, rightReps: 2.5 })
      expectFieldErrors(steps, { rightWeight: 'OUT_OF_RANGE', rightReps: 'OUT_OF_RANGE' })
    })

    it('should return 404 for a set of another workout', async () => {
      const other = (await loadSnapshot()).find(item => item.id !== workout.id)
      const result = await PATCH(`/workouts/${workout.id}/sets/${other.sets[0].id}`, { reps: 5 })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 404 for a set of a foreign workout', async () => {
      server.setAuth('standard')
      const foreignSetId = (await loadSnapshot())[0].sets[0].id
      server.setAuth('admin')
      const result = await PATCH(`/workouts/${foreignWorkoutId}/sets/${foreignSetId}`, { reps: 5 })
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('PATCH /workouts/:id/exercises/:workoutExerciseId', () => {
    it('should set the warmup timestamp', async () => {
      const workoutExercise = workout.exercises[0]
      const result = await PATCH(`/workouts/${workout.id}/exercises/${workoutExercise.id}`, { warmupCompletedAt: '2026-12-10T08:03:00.000Z' })
      expect(result.status).to.equal(200)
      expect(result.data).to.have.all.keys(EXERCISE_RECORD_KEYS)
      expect(result.data).to.include({
        id: workoutExercise.id,
        workoutId: workout.id,
        exerciseId: workoutExercise.exerciseId,
        warmupRestSeconds: workoutExercise.warmupRestSeconds,
        warmupCompletedAt: '2026-12-10T08:03:00.000Z'
      })
      const stored = (await loadSnapshot()).find(item => item.id === workout.id).exercises[0]
      expect(stored).to.deep.equal(result.data)
    })

    it('should accept null to reset the warmup', async () => {
      const result = await PATCH(`/workouts/${workout.id}/exercises/${workout.exercises[0].id}`, { warmupCompletedAt: null })
      expect(result.status).to.equal(200)
      expect(result.data.warmupCompletedAt).to.equal(null)
    })

    it('should not change the stored warmup rest', async () => {
      const workoutExercise = workout.exercises[0]
      const result = await PATCH(`/workouts/${workout.id}/exercises/${workoutExercise.id}`, { warmupRestSeconds: 5 })
      expect(result.status).to.equal(200)
      expect(result.data.warmupRestSeconds).to.equal(workoutExercise.warmupRestSeconds)
    })

    it('should reject an invalid timestamp', async () => {
      const result = await PATCH(`/workouts/${workout.id}/exercises/${workout.exercises[0].id}`, { warmupCompletedAt: 'now' })
      expectFieldErrors(result, { warmupCompletedAt: 'INVALID_TYPE' })
    })

    it('should return 404 for a workout exercise of another workout', async () => {
      const other = await POST('/workouts', workoutBody([], { exercises: [workoutExerciseBody(exerciseId)] }))
      expect(other.status).to.equal(201)
      const result = await PATCH(`/workouts/${workout.id}/exercises/${other.data.exercises[0].id}`, { warmupCompletedAt: null })
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should return 404 for an unknown workout exercise and an unknown workout', async () => {
      const unknownExercise = await PATCH(`/workouts/${workout.id}/exercises/${randomUUID()}`, { warmupCompletedAt: null })
      expectApiError(unknownExercise, 404, 'NOT_FOUND')
      const unknownWorkout = await PATCH(`/workouts/${randomUUID()}/exercises/${workout.exercises[0].id}`, { warmupCompletedAt: null })
      expectApiError(unknownWorkout, 404, 'NOT_FOUND')
    })

    it('should return 404 for a workout exercise of a foreign workout', async () => {
      server.setAuth('standard')
      const foreignWorkoutExerciseId = (await loadSnapshot())[0].exercises[0].id
      server.setAuth('admin')
      const result = await PATCH(`/workouts/${foreignWorkoutId}/exercises/${foreignWorkoutExerciseId}`, { warmupCompletedAt: null })
      expectApiError(result, 404, 'NOT_FOUND')
    })
  })

  describe('Workout structure', () => {
    let addedExerciseId
    let structure
    let ownSets
    let ownWorkoutExercise
    let systemWorkoutExercise
    let addedWorkoutExercise

    const findStructure = async () => (await loadSnapshot()).find(item => item.id === structure.id)
    const setsOf = (record, id) => record.sets.filter(set => set.exerciseId === id)

    before(async () => {
      addedExerciseId = (await POST('/exercises', { id: randomUUID(), name: 'Added Exercise', category: 'COMPOUND' })).data.id
      ownSets = [1, 2, 3].map(setNumber => setBody(exerciseId, { planExerciseId, setNumber, sortOrder: setNumber - 1 }))
      ownWorkoutExercise = workoutExerciseBody(exerciseId)
      systemWorkoutExercise = workoutExerciseBody(systemExerciseId)
      const result = await POST('/workouts', workoutBody([...ownSets, setBody(systemExerciseId, { sortOrder: 3 })], {
        planId, exercises: [ownWorkoutExercise, systemWorkoutExercise]
      }))
      expect(result.status).to.equal(201)
      structure = result.data
    })

    describe('POST /workouts/:id/sets', () => {
      let body

      it('should add the set and return the workout record', async () => {
        body = setBody(exerciseId, { planExerciseId, setNumber: 4, sortOrder: 4, ...UNILATERAL_FIELDS })
        const result = await POST(`/workouts/${structure.id}/sets`, body)
        expect(result.status).to.equal(201)
        expect(result.data).to.have.all.keys(RECORD_KEYS)
        expect(result.data.sets).to.have.length(5)
        expect(result.data.sets[4]).to.have.all.keys(SET_RECORD_KEYS)
        expect(result.data.sets[4]).to.include({
          id: body.id, workoutId: structure.id, planExerciseId, exerciseId, setNumber: 4, sortOrder: 4, ...UNILATERAL_FIELDS
        })
        expect(result.data.exercises).to.deep.equal(structure.exercises)
        structure = result.data
      })

      it('should return the stored workout for a resend and ignore the body', async () => {
        const result = await POST(`/workouts/${structure.id}/sets`, { ...body, weight: 100 })
        expect(result.status).to.equal(200)
        expect(result.data).to.deep.equal(structure)
      })

      it('should store null for a plan exercise that is not in the plan of the workout', async () => {
        const result = await POST(`/workouts/${structure.id}/sets`, setBody(systemExerciseId, { planExerciseId: randomUUID(), setNumber: 2, sortOrder: 5 }))
        expect(result.status).to.equal(201)
        expect(result.data.sets[5]).to.include({ exerciseId: systemExerciseId, planExerciseId: null })
        structure = result.data
      })

      it('should return 409 CONFLICT for a set id of another workout', async () => {
        const result = await POST(`/workouts/${structure.id}/sets`, setBody(exerciseId, { id: workout.sets[0].id }))
        expectApiError(result, 409, 'CONFLICT')
      })

      it('should reject an exercise without a workout exercise in the workout', async () => {
        const result = await POST(`/workouts/${structure.id}/sets`, setBody(addedExerciseId))
        expectFieldErrors(result, { exerciseId: 'INVALID_OPTION' })
      })

      it('should reject values off the step and min above max reps', async () => {
        const result = await POST(`/workouts/${structure.id}/sets`, setBody(exerciseId, { weight: 2.25, targetMinReps: 12, targetMaxReps: 8 }))
        expectFieldErrors(result, { weight: 'OUT_OF_RANGE', targetMinReps: 'OUT_OF_RANGE' })
      })

      it('should require the set fields', async () => {
        const result = await POST(`/workouts/${structure.id}/sets`, { id: 'not-a-uuid' })
        expectFieldErrors(result, {
          id: 'INVALID_TYPE',
          exerciseId: 'REQUIRED',
          setNumber: 'REQUIRED',
          sortOrder: 'REQUIRED',
          targetMinReps: 'REQUIRED',
          targetMaxReps: 'REQUIRED',
          restSeconds: 'REQUIRED'
        })
      })

      it('should return 404 for a foreign and an unknown workout', async () => {
        const foreign = await POST(`/workouts/${foreignWorkoutId}/sets`, setBody(foreignExerciseId))
        expectApiError(foreign, 404, 'NOT_FOUND')
        const unknown = await POST(`/workouts/${randomUUID()}/sets`, setBody(exerciseId))
        expectApiError(unknown, 404, 'NOT_FOUND')
      })
    })

    describe('DELETE /workouts/:id/sets/:setId', () => {
      it('should delete the set and renumber the remaining sets of the exercise', async () => {
        const result = await DELETE(`/workouts/${structure.id}/sets/${ownSets[1].id}`)
        expect(result.status).to.equal(204)
        const stored = await findStructure()
        expect(stored.sets).to.have.length(5)
        const remaining = setsOf(stored, exerciseId)
        expect(remaining.map(set => set.id)).to.deep.equal([ownSets[0].id, ownSets[2].id, structure.sets[4].id])
        expect(remaining.map(set => set.setNumber)).to.deep.equal([1, 2, 3])
        // Sets of other exercises keep their numbers
        expect(setsOf(stored, systemExerciseId).map(set => set.setNumber)).to.deep.equal([1, 2])
        structure = stored
      })

      it('should renumber sets that share a number by their sortOrder', async () => {
        const [later, earlier, last] = [[4, 9], [4, 8], [5, 10]].map(([setNumber, sortOrder]) => setBody(exerciseId, { setNumber, sortOrder }))
        for (const body of [later, earlier, last]) {
          expect((await POST(`/workouts/${structure.id}/sets`, body)).status).to.equal(201)
        }

        expect((await DELETE(`/workouts/${structure.id}/sets/${last.id}`)).status).to.equal(204)

        const numbers = Object.fromEntries(setsOf(await findStructure(), exerciseId).map(set => [set.id, set.setNumber]))
        expect([numbers[earlier.id], numbers[later.id]]).to.deep.equal([4, 5])

        // The following tests work on the three sets from before
        expect((await DELETE(`/workouts/${structure.id}/sets/${later.id}`)).status).to.equal(204)
        expect((await DELETE(`/workouts/${structure.id}/sets/${earlier.id}`)).status).to.equal(204)
        structure = await findStructure()
      })

      it('should return 404 for a deleted set and a set of another workout', async () => {
        const deleted = await DELETE(`/workouts/${structure.id}/sets/${ownSets[1].id}`)
        expectApiError(deleted, 404, 'NOT_FOUND')
        const other = await DELETE(`/workouts/${structure.id}/sets/${workout.sets[0].id}`)
        expectApiError(other, 404, 'NOT_FOUND')
      })

      it('should return 404 for a foreign and an unknown workout', async () => {
        server.setAuth('standard')
        const foreignSetId = (await loadSnapshot())[0].sets[0].id
        server.setAuth('admin')
        const foreign = await DELETE(`/workouts/${foreignWorkoutId}/sets/${foreignSetId}`)
        expectApiError(foreign, 404, 'NOT_FOUND')
        const unknown = await DELETE(`/workouts/${randomUUID()}/sets/${ownSets[0].id}`)
        expectApiError(unknown, 404, 'NOT_FOUND')
      })

      it('should return 409 CONFLICT for the last set of an exercise', async () => {
        const [first, last] = setsOf(structure, systemExerciseId)
        expect((await DELETE(`/workouts/${structure.id}/sets/${first.id}`)).status).to.equal(204)
        const result = await DELETE(`/workouts/${structure.id}/sets/${last.id}`)
        expectApiError(result, 409, 'CONFLICT')
        structure = await findStructure()
        expect(setsOf(structure, systemExerciseId).map(set => set.setNumber)).to.deep.equal([1])
      })
    })

    describe('POST /workouts/:id/exercises', () => {
      const exerciseBody = (id, sets, overrides = {}) => ({ ...workoutExerciseBody(id, { warmupRestSeconds: 60 }), sets, ...overrides })

      it('should add the workout exercise with its sets and return the workout record', async () => {
        addedWorkoutExercise = exerciseBody(addedExerciseId, [
          setBody(addedExerciseId, { sortOrder: 10, planExerciseId }),
          setBody(addedExerciseId, { setNumber: 2, sortOrder: 11, ...UNILATERAL_FIELDS })
        ])
        const result = await POST(`/workouts/${structure.id}/exercises`, addedWorkoutExercise)
        expect(result.status).to.equal(201)
        expect(result.data).to.have.all.keys(RECORD_KEYS)
        expect(result.data.exercises).to.have.length(3)
        const stored = result.data.exercises.find(workoutExercise => workoutExercise.id === addedWorkoutExercise.id)
        expect(stored).to.have.all.keys(EXERCISE_RECORD_KEYS)
        expect(stored).to.include({ workoutId: structure.id, exerciseId: addedExerciseId, warmupRestSeconds: 60, warmupCompletedAt: null })
        expect(result.data.sets).to.have.length(6)
        expect(result.data.sets.slice(4).map(set => set.id)).to.deep.equal(addedWorkoutExercise.sets.map(set => set.id))
        // The plan exercise belongs to the plan of the workout, so it is kept
        expect(result.data.sets[4]).to.include({ exerciseId: addedExerciseId, planExerciseId, sortOrder: 10, ...BILATERAL_FIELDS })
        expect(result.data.sets[5]).to.include({ setNumber: 2, ...UNILATERAL_FIELDS })
        structure = result.data
      })

      it('should return the stored workout for a resend and ignore the body', async () => {
        const result = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(systemExerciseId, [setBody(systemExerciseId)], { id: addedWorkoutExercise.id }))
        expect(result.status).to.equal(200)
        expect(result.data).to.deep.equal(structure)
      })

      it('should return 409 CONFLICT for ids of another workout', async () => {
        const freeExerciseId = (await GET('/exercises/snapshot')).data.find(exercise => exercise.isSystem && exercise.id !== systemExerciseId).id
        const takenExercise = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(freeExerciseId, [setBody(freeExerciseId)], { id: workout.exercises[0].id }))
        expectApiError(takenExercise, 409, 'CONFLICT')
        const takenSet = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(freeExerciseId, [setBody(freeExerciseId, { id: workout.sets[0].id })]))
        expectApiError(takenSet, 409, 'CONFLICT')
        expect((await findStructure()).exercises).to.have.length(3)
      })

      it('should reject an exercise that is not visible', async () => {
        const result = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(foreignExerciseId, [setBody(foreignExerciseId)]))
        expectFieldErrors(result, { exerciseId: 'INVALID_OPTION' })
      })

      it('should reject an exercise that is already in the workout', async () => {
        const result = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(exerciseId, [setBody(exerciseId)]))
        expectFieldErrors(result, { exerciseId: 'DUPLICATE_VALUE' })
      })

      it('should reject no sets, duplicate set ids and sets of another exercise', async () => {
        const empty = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(addedExerciseId, []))
        expectFieldErrors(empty, { sets: 'REQUIRED' })
        const set = setBody(addedExerciseId)
        const duplicate = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(addedExerciseId, [set, { ...set, setNumber: 2 }]))
        expectFieldErrors(duplicate, { sets: 'DUPLICATE_VALUE' })
        const other = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(addedExerciseId, [setBody(addedExerciseId), setBody(exerciseId)]))
        expectFieldErrors(other, { sets: 'INVALID_OPTION' })
      })

      it('should require the fields and reject values off the step', async () => {
        const missing = await POST(`/workouts/${structure.id}/exercises`, {})
        expectFieldErrors(missing, { id: 'REQUIRED', exerciseId: 'REQUIRED', warmupRestSeconds: 'REQUIRED', sets: 'REQUIRED' })
        const steps = await POST(`/workouts/${structure.id}/exercises`, exerciseBody(addedExerciseId, [setBody(addedExerciseId, { weight: 2.25 })], { warmupRestSeconds: 1.5 }))
        expectFieldErrors(steps, { warmupRestSeconds: 'OUT_OF_RANGE', 'sets[0].weight': 'OUT_OF_RANGE' })
      })

      it('should return 404 for a foreign and an unknown workout', async () => {
        const foreign = await POST(`/workouts/${foreignWorkoutId}/exercises`, exerciseBody(addedExerciseId, [setBody(addedExerciseId)]))
        expectApiError(foreign, 404, 'NOT_FOUND')
        const unknown = await POST(`/workouts/${randomUUID()}/exercises`, exerciseBody(addedExerciseId, [setBody(addedExerciseId)]))
        expectApiError(unknown, 404, 'NOT_FOUND')
      })
    })

    describe('PUT /workouts/:id/exercise-order', () => {
      const exerciseOrder = (record) => [...new Set(record.sets.map(set => set.exerciseId))]

      it('should put the listed exercises first and rewrite the sort order of all sets', async () => {
        const storedIds = structure.sets.map(set => set.id)
        const result = await PUT(`/workouts/${structure.id}/exercise-order`, { ids: [addedWorkoutExercise.id, systemWorkoutExercise.id] })
        expect(result.status).to.equal(200)
        expect(result.data).to.have.all.keys(RECORD_KEYS)
        expect(exerciseOrder(result.data)).to.deep.equal([addedExerciseId, systemExerciseId, exerciseId])
        expect(result.data.sets.map(set => set.sortOrder)).to.deep.equal([0, 1, 2, 3, 4, 5])
        // Stored order was own (3 sets), system (1 set), added (2 sets)
        expect(result.data.sets.map(set => set.id)).to.deep.equal([storedIds[4], storedIds[5], storedIds[3], storedIds[0], storedIds[1], storedIds[2]])
        expect(setsOf(result.data, exerciseId).map(set => set.setNumber)).to.deep.equal([1, 2, 3])
        expect(result.data.exercises).to.deep.equal(structure.exercises)
        expect(await findStructure()).to.deep.equal(result.data)
        structure = result.data
      })

      it('should ignore unknown ids and keep the order of the unlisted exercises behind', async () => {
        const result = await PUT(`/workouts/${structure.id}/exercise-order`, { ids: [randomUUID(), ownWorkoutExercise.id] })
        expect(result.status).to.equal(200)
        expect(exerciseOrder(result.data)).to.deep.equal([exerciseId, addedExerciseId, systemExerciseId])
        expect(result.data.sets.map(set => set.sortOrder)).to.deep.equal([0, 1, 2, 3, 4, 5])
        structure = result.data
      })

      it('should order the sets of one exercise by set number', async () => {
        const sets = [setBody(exerciseId, { setNumber: 2, sortOrder: 0 }), setBody(systemExerciseId, { sortOrder: 1 }), setBody(exerciseId, { sortOrder: 2 })]
        const created = await POST('/workouts', workoutBody(sets, { exercises: [workoutExerciseBody(exerciseId), workoutExerciseBody(systemExerciseId)] }))
        const result = await PUT(`/workouts/${created.data.id}/exercise-order`, { ids: [] })
        expect(result.status).to.equal(200)
        expect(result.data.sets.map(set => set.id)).to.deep.equal([sets[2].id, sets[0].id, sets[1].id])
        expect(result.data.sets.map(set => set.sortOrder)).to.deep.equal([0, 1, 2])
      })

      it('should keep exercises without a workout exercise at the end', async () => {
        const sets = [setBody(exerciseId, { sortOrder: 0 }), setBody(systemExerciseId, { sortOrder: 1 }), setBody(addedExerciseId, { sortOrder: 2 })]
        const listed = workoutExerciseBody(addedExerciseId)
        const created = await POST('/workouts', workoutBody(sets, { exercises: [workoutExerciseBody(systemExerciseId), listed] }))
        const result = await PUT(`/workouts/${created.data.id}/exercise-order`, { ids: [listed.id] })
        expect(result.status).to.equal(200)
        expect(exerciseOrder(result.data)).to.deep.equal([addedExerciseId, systemExerciseId, exerciseId])
      })

      it('should reject missing and invalid ids', async () => {
        const missing = await PUT(`/workouts/${structure.id}/exercise-order`, {})
        expectFieldErrors(missing, { ids: 'REQUIRED' })
        const invalid = await PUT(`/workouts/${structure.id}/exercise-order`, { ids: ['not-a-uuid'] })
        expectFieldErrors(invalid, { 'ids[0]': 'INVALID_TYPE' })
      })

      it('should return 404 for a foreign and an unknown workout', async () => {
        const foreign = await PUT(`/workouts/${foreignWorkoutId}/exercise-order`, { ids: [] })
        expectApiError(foreign, 404, 'NOT_FOUND')
        const unknown = await PUT(`/workouts/${randomUUID()}/exercise-order`, { ids: [] })
        expectApiError(unknown, 404, 'NOT_FOUND')
      })
    })

    describe('DELETE /workouts/:id/exercises/:workoutExerciseId', () => {
      it('should delete the workout exercise with its sets', async () => {
        const result = await DELETE(`/workouts/${structure.id}/exercises/${addedWorkoutExercise.id}`)
        expect(result.status).to.equal(204)
        const stored = await findStructure()
        expect(stored.exercises.map(workoutExercise => workoutExercise.id)).to.have.members([ownWorkoutExercise.id, systemWorkoutExercise.id])
        expect(setsOf(stored, addedExerciseId)).to.have.length(0)
        expect(stored.sets).to.have.length(4)
      })

      it('should return 404 for a deleted workout exercise and one of another workout', async () => {
        const deleted = await DELETE(`/workouts/${structure.id}/exercises/${addedWorkoutExercise.id}`)
        expectApiError(deleted, 404, 'NOT_FOUND')
        const other = await DELETE(`/workouts/${structure.id}/exercises/${workout.exercises[0].id}`)
        expectApiError(other, 404, 'NOT_FOUND')
      })

      it('should return 404 for a foreign and an unknown workout', async () => {
        server.setAuth('standard')
        const foreignWorkoutExerciseId = (await loadSnapshot())[0].exercises[0].id
        server.setAuth('admin')
        const foreign = await DELETE(`/workouts/${foreignWorkoutId}/exercises/${foreignWorkoutExerciseId}`)
        expectApiError(foreign, 404, 'NOT_FOUND')
        const unknown = await DELETE(`/workouts/${randomUUID()}/exercises/${ownWorkoutExercise.id}`)
        expectApiError(unknown, 404, 'NOT_FOUND')
      })

      it('should return 409 CONFLICT for the last workout exercise', async () => {
        expect((await DELETE(`/workouts/${structure.id}/exercises/${systemWorkoutExercise.id}`)).status).to.equal(204)
        const result = await DELETE(`/workouts/${structure.id}/exercises/${ownWorkoutExercise.id}`)
        expectApiError(result, 409, 'CONFLICT')
        const stored = await findStructure()
        expect(stored.exercises).to.have.length(1)
        expect(stored.sets).to.have.length(3)
      })
    })
  })

  describe('DELETE /workouts/:id', () => {
    it('should return 404 for a workout of another user', async () => {
      const result = await DELETE(`/workouts/${foreignWorkoutId}`)
      expectApiError(result, 404, 'NOT_FOUND')
    })

    it('should delete the workout with its sets and exercises', async () => {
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
