const { randomUUID } = require('crypto')
const { GET, POST, PATCH, DELETE } = server.httpOperations()

const createPlan = (name, description) => POST('/plans', { id: randomUUID(), name, description })

const addPlanExercise = (planId, body) => POST(`/plans/${planId}/exercises`, { id: randomUUID(), sortOrder: 0, ...body })

const createExercise = async (name, muscleGroups = ['CHEST']) => {
  const result = await POST('/exercises', { id: randomUUID(), name, description: 'Test', category: 'COMPOUND', muscleGroups })
  return result.data.id
}

describe('Workout endpoints', () => {
  let testPlanId
  let testExerciseId
  let createdWorkoutId

  before(async function () {
    await server.checkConnection()
    await server.reset()
    server.setService('/api')
    await server.setAuth('admin')

    testExerciseId = await createExercise('Workout Test Exercise')
    const planResult = await createPlan('Workout Test Plan', 'Test plan for workouts')
    testPlanId = planResult.data.id
    await addPlanExercise(testPlanId, {
      exerciseId: testExerciseId,
      sets: 3,
      minReps: 8,
      maxReps: 12,
      restSeconds: 60
    })
  })

  describe('POST /workouts', () => {
    it('should create a workout from own plan', async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      expect(result.status).to.equal(201)
      expect(result.data).to.have.property('id')
      expect(result.data.planId).to.equal(testPlanId)
      expect(result.data.planName).to.equal('Workout Test Plan')
      expect(result.data.status).to.equal('IN_PROGRESS')
      expect(result.data.sets).to.be.an('array')
      expect(result.data.sets).to.have.length(3) // 3 sets from plan
      createdWorkoutId = result.data.id
    })

    it('should not allow creating second active workout', async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      expect(result.status).to.equal(400)
      expect(result.data.code).to.equal('INVALID_REQUEST')
    })

    it('should return 404 for non-existent plan', async () => {
      // First complete the active workout
      await PATCH(`/workouts/${createdWorkoutId}`, { action: 'complete', forceComplete: true })

      const result = await POST('/workouts', { planId: 'non-existent-plan-id' })
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should allow creating workout from system plan', async () => {
      const snapshot = await GET('/plans/snapshot')
      const systemPlan = snapshot.data.find(plan => plan.isSystem)
      const result = await POST('/workouts', { planId: systemPlan.id })
      expect(result.status).to.equal(201)
      expect(result.data.status).to.equal('IN_PROGRESS')
      await PATCH(`/workouts/${result.data.id}`, { action: 'abandon' })
    })

    it('should return 403 for plan owned by another user', async () => {
      // Create a plan as admin
      const planResult = await createPlan('Admin Plan', 'Test')
      const adminPlanId = planResult.data.id

      // Switch to standard user
      await server.setAuth('standard')

      const result = await POST('/workouts', { planId: adminPlanId })
      expect(result.status).to.equal(403)
      expect(result.data.code).to.equal('FORBIDDEN')

      // Switch back to admin
      await server.setAuth('admin')
    })

    it('should keep a rest of zero seconds from the plan exercise', async () => {
      const plan = await createPlan('Zero Rest Plan', 'Test')
      await addPlanExercise(plan.data.id, { exerciseId: testExerciseId, sets: 1, restSeconds: 0 })
      const result = await POST('/workouts', { planId: plan.data.id })
      expect(result.status).to.equal(201)
      expect(result.data.sets[0].restSeconds).to.equal(0)
      await PATCH(`/workouts/${result.data.id}`, { action: 'abandon' })
    })

    it('should snapshot target values from plan exercises', async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      expect(result.status).to.equal(201)

      const firstSet = result.data.sets[0]
      expect(firstSet.targetMinReps).to.equal(8)
      expect(firstSet.targetMaxReps).to.equal(12)
      expect(firstSet.restSeconds).to.equal(60)
      expect(firstSet.setNumber).to.equal(1)
      expect(firstSet.exerciseId).to.equal(testExerciseId)

      createdWorkoutId = result.data.id
    })
  })

  describe('GET /workouts', () => {
    it('should return list of workouts', async () => {
      const result = await GET('/workouts')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array')
      result.data.forEach(workout => {
        expect(workout).to.have.property('id')
        expect(workout).to.have.property('planName')
        expect(workout).to.have.property('status')
        expect(workout).to.have.property('duration')
        expect(workout).to.have.property('setsCompleted')
        expect(workout).to.have.property('totalSets')
      })
    })

    it('should filter by status', async () => {
      const result = await GET('/workouts?status=COMPLETED')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array')
      result.data.forEach(workout => {
        expect(workout.status).to.equal('COMPLETED')
      })
    })

    it('should reject an invalid status filter', async () => {
      const result = await GET('/workouts?status=FOO')
      expect(result.status).to.equal(422)
      expect(result.data.code).to.equal('VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ status: 'INVALID_OPTION' })
    })

    it('should return count when count=true', async () => {
      const result = await GET('/workouts?count=true')
      expect(result.status).to.equal(200)
      const count = parseInt(result.data)
      expect(count).to.be.a('number')
      expect(count).to.be.at.least(0)
    })

    it('should support pagination', async () => {
      const result = await GET('/workouts?skip=0')
      expect(result.status).to.equal(200)
      expect(result.data).to.be.an('array')
    })
  })

  describe('GET /workouts/active', () => {
    it('should return active workout', async () => {
      const result = await GET('/workouts/active')
      expect(result.status).to.equal(200)
      if (result.data) {
        expect(result.data.status).to.be.oneOf(['IN_PROGRESS', 'PAUSED'])
        expect(result.data).to.have.property('sets')
      }
    })

    it('should return null when no active workout', async () => {
      // Complete the active workout first
      if (createdWorkoutId) {
        await PATCH(`/workouts/${createdWorkoutId}`, { action: 'complete', forceComplete: true })
      }

      const result = await GET('/workouts/active')
      expect(result.status).to.equal(200)
      // res.send(null) returns empty string, so check for falsy value
      expect(result.data).to.satisfy(v => !v || v === null)
    })
  })

  describe('GET /workouts/:id', () => {
    let workoutIdForGet

    before(async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      workoutIdForGet = result.data.id
    })

    it('should return workout with sets', async () => {
      const result = await GET(`/workouts/${workoutIdForGet}`)
      expect(result.status).to.equal(200)
      expect(result.data).to.have.property('id', workoutIdForGet)
      expect(result.data).to.have.property('sets')
      expect(result.data.sets).to.be.an('array')
      expect(result.data.sets[0].exercise.id).to.equal(testExerciseId)
    })

    it('should include exercise userNote when available', async () => {
      await POST(`/exercises/${testExerciseId}/note`, { note: 'Don\'t bounce the reps' })
      const result = await GET(`/workouts/${workoutIdForGet}`)
      expect(result.status).to.equal(200)
      expect(result.data.sets[0].exercise.userNote).to.equal('Don\'t bounce the reps')
    })

    it('should return consistent userNoteCreatedAt after latest note update', async () => {
      const created = await POST(`/exercises/${testExerciseId}/note`, { note: 'Keep core tight' })
      expect(created.status).to.equal(201)
      expect(created.data.latestNoteCreatedAt).to.exist

      const updated = await PATCH(`/exercises/${testExerciseId}/note/${created.data.note.id}`, {
        note: 'Keep core very tight'
      })
      expect(updated.status).to.equal(200)
      expect(updated.data.latestNoteCreatedAt).to.exist

      const workoutResult = await GET(`/workouts/${workoutIdForGet}`)
      expect(workoutResult.status).to.equal(200)
      expect(workoutResult.data.sets[0].exercise.userNote).to.equal('Keep core very tight')
      expect(new Date(workoutResult.data.sets[0].exercise.userNoteCreatedAt).getTime()).to.equal(new Date(updated.data.latestNoteCreatedAt).getTime())
    })

    it('should return 404 for non-existent workout', async () => {
      const result = await GET('/workouts/non-existent-id')
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 403 for workout owned by another user', async () => {
      // Switch to standard user
      await server.setAuth('standard')

      const result = await GET(`/workouts/${workoutIdForGet}`)
      expect(result.status).to.equal(403)
      expect(result.data.code).to.equal('FORBIDDEN')

      // Switch back to admin
      await server.setAuth('admin')
    })

    after(async () => {
      if (workoutIdForGet) {
        await PATCH(`/workouts/${workoutIdForGet}`, { action: 'complete', forceComplete: true })
      }
    })
  })

  describe('PATCH /workouts/:id (status changes)', () => {
    let statusWorkoutId

    beforeEach(async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      statusWorkoutId = result.data.id
    })

    afterEach(async () => {
      if (statusWorkoutId) {
        try {
          await DELETE(`/workouts/${statusWorkoutId}`)
        } catch (e) {
          // Ignore if already deleted
        }
      }
    })

    it('should pause an in-progress workout', async () => {
      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'pause' })
      expect(result.status).to.equal(200)
      expect(result.data.status).to.equal('PAUSED')
      expect(result.data.pausedAt).to.not.equal(null)
    })

    it('should resume a paused workout', async () => {
      await PATCH(`/workouts/${statusWorkoutId}`, { action: 'pause' })

      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'resume' })
      expect(result.status).to.equal(200)
      expect(result.data.status).to.equal('IN_PROGRESS')
      expect(result.data.pausedAt).to.equal(null)
      expect(result.data.totalPausedMs).to.be.at.least(0)
    })

    it('should complete a workout', async () => {
      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'complete', forceComplete: true })
      expect(result.status).to.equal(200)
      expect(result.data.status).to.equal('COMPLETED')
      expect(result.data.completedAt).to.not.equal(null)
    })

    it('should require forceComplete when sets are missing', async () => {
      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'complete' })
      expect(result.status).to.equal(409)
      expect(result.data.code).to.equal('CONFLICT')
    })

    it('should abandon a workout', async () => {
      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'abandon' })
      expect(result.status).to.equal(200)
      expect(result.data.status).to.equal('ABANDONED')
      expect(result.data.completedAt).to.not.equal(null)
    })

    it('should not pause an already paused workout', async () => {
      await PATCH(`/workouts/${statusWorkoutId}`, { action: 'pause' })
      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'pause' })
      expect(result.status).to.equal(400)
      expect(result.data.code).to.equal('INVALID_REQUEST')
    })

    it('should not resume an in-progress workout', async () => {
      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'resume' })
      expect(result.status).to.equal(400)
      expect(result.data.code).to.equal('INVALID_REQUEST')
    })

    it('should return 404 for non-existent workout', async () => {
      const result = await PATCH('/workouts/non-existent-id', { action: 'complete', forceComplete: true })
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 403 for workout owned by another user', async () => {
      await server.setAuth('standard')

      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'complete', forceComplete: true })
      expect(result.status).to.equal(403)
      expect(result.data.code).to.equal('FORBIDDEN')

      await server.setAuth('admin')
    })

    it('should return 422 for invalid action', async () => {
      const result = await PATCH(`/workouts/${statusWorkoutId}`, { action: 'invalid' })
      expect(result.status).to.equal(422)
      expect(result.data.code).to.equal('VALIDATION_FAILED')
      expect(result.data.fieldErrors.action).to.equal('INVALID_OPTION')
    })
  })

  describe('PATCH /workouts/:id/sets/:setId', () => {
    let setWorkoutId
    let testSetId

    before(async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      setWorkoutId = result.data.id
      testSetId = result.data.sets[0].id
    })

    it('should update set weight and reps', async () => {
      const result = await PATCH(`/workouts/${setWorkoutId}/sets/${testSetId}`, {
        weight: 80.5,
        reps: 10
      })
      expect(result.status).to.equal(200)
      expect(result.data.weight).to.equal(80.5)
      expect(result.data.reps).to.equal(10)
    })

    it('should update only weight', async () => {
      const result = await PATCH(`/workouts/${setWorkoutId}/sets/${testSetId}`, {
        weight: 85
      })
      expect(result.status).to.equal(200)
      expect(result.data.weight).to.equal(85)
    })

    it('should update only reps', async () => {
      const result = await PATCH(`/workouts/${setWorkoutId}/sets/${testSetId}`, {
        reps: 12
      })
      expect(result.status).to.equal(200)
      expect(result.data.reps).to.equal(12)
    })

    it('should return 404 for non-existent workout', async () => {
      const result = await PATCH(`/workouts/non-existent-id/sets/${testSetId}`, {
        weight: 80
      })
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 404 for non-existent set', async () => {
      const result = await PATCH(`/workouts/${setWorkoutId}/sets/non-existent-set`, {
        weight: 80
      })
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 403 for workout owned by another user', async () => {
      await server.setAuth('standard')

      const result = await PATCH(`/workouts/${setWorkoutId}/sets/${testSetId}`, {
        weight: 80
      })
      expect(result.status).to.equal(403)
      expect(result.data.code).to.equal('FORBIDDEN')

      await server.setAuth('admin')
    })

    after(async () => {
      if (setWorkoutId) {
        await PATCH(`/workouts/${setWorkoutId}`, { action: 'complete', forceComplete: true })
      }
    })
  })

  describe('PATCH /workouts/:id/exercises/:exerciseId/execution-feedback', () => {
    let feedbackWorkoutId

    before(async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      feedbackWorkoutId = result.data.id
    })

    it('should save positive execution feedback for an exercise', async () => {
      const result = await PATCH(`/workouts/${feedbackWorkoutId}/exercises/${testExerciseId}/execution-feedback`, {
        feedback: 'POSITIVE'
      })
      expect(result.status).to.equal(200)
      expect(result.data.exerciseId).to.equal(testExerciseId)
      expect(result.data.feedback).to.equal('POSITIVE')
    })

    it('should update execution feedback for the same exercise', async () => {
      const result = await PATCH(`/workouts/${feedbackWorkoutId}/exercises/${testExerciseId}/execution-feedback`, {
        feedback: 'NEGATIVE'
      })
      expect(result.status).to.equal(200)
      expect(result.data.feedback).to.equal('NEGATIVE')
    })

    it('should expose latest feedback on workout exercise data', async () => {
      const result = await GET(`/workouts/${feedbackWorkoutId}`)
      expect(result.status).to.equal(200)
      expect(result.data.sets[0].exercise.lastExecutionFeedback).to.equal('NEGATIVE')
    })

    it('should return 422 for invalid feedback value', async () => {
      const result = await PATCH(`/workouts/${feedbackWorkoutId}/exercises/${testExerciseId}/execution-feedback`, {
        feedback: 'INVALID'
      })
      expect(result.status).to.equal(422)
      expect(result.data.code).to.equal('VALIDATION_FAILED')
      expect(result.data.fieldErrors.feedback).to.equal('INVALID_OPTION')
    })

    it('should return 404 for non-existent workout', async () => {
      const result = await PATCH(`/workouts/non-existent-id/exercises/${testExerciseId}/execution-feedback`, {
        feedback: 'POSITIVE'
      })
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 404 when exercise is not in workout', async () => {
      const newExerciseId = await createExercise('Workout Unused Exercise', ['BACK'])
      const result = await PATCH(`/workouts/${feedbackWorkoutId}/exercises/${newExerciseId}/execution-feedback`, {
        feedback: 'POSITIVE'
      })
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 403 for workout owned by another user', async () => {
      await server.setAuth('standard')
      const result = await PATCH(`/workouts/${feedbackWorkoutId}/exercises/${testExerciseId}/execution-feedback`, {
        feedback: 'POSITIVE'
      })
      expect(result.status).to.equal(403)
      expect(result.data.code).to.equal('FORBIDDEN')
      await server.setAuth('admin')
    })

    after(async () => {
      if (feedbackWorkoutId) {
        await PATCH(`/workouts/${feedbackWorkoutId}`, { action: 'complete', forceComplete: true })
      }
    })
  })

  describe('POST /workouts/:id/sets/:setId/complete', () => {
    let completeWorkoutId
    let completeSetId
    let secondSetId

    before(async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      completeWorkoutId = result.data.id
      completeSetId = result.data.sets[0].id
      secondSetId = result.data.sets[1].id
    })

    it('should complete a set and return rest time', async () => {
      const result = await POST(`/workouts/${completeWorkoutId}/sets/${completeSetId}/complete`)
      expect(result.status).to.equal(200)
      expect(result.data.set.completedAt).to.not.equal(null)
      expect(result.data).to.have.property('restSeconds')
      expect(result.data).to.have.property('nextSetId')
      expect(result.data.nextSetId).to.equal(secondSetId)
    })

    it('should not complete an already completed set', async () => {
      const result = await POST(`/workouts/${completeWorkoutId}/sets/${completeSetId}/complete`)
      expect(result.status).to.equal(400)
      expect(result.data.code).to.equal('INVALID_REQUEST')
    })

    it('should return null nextSetId for last set', async () => {
      // Complete second set
      await POST(`/workouts/${completeWorkoutId}/sets/${secondSetId}/complete`)

      // Get workout to find last set
      const workoutResult = await GET(`/workouts/${completeWorkoutId}`)
      const lastSet = workoutResult.data.sets[workoutResult.data.sets.length - 1]

      const result = await POST(`/workouts/${completeWorkoutId}/sets/${lastSet.id}/complete`)
      expect(result.status).to.equal(200)
      expect(result.data.nextSetId).to.equal(null)
    })

    it('should return 404 for non-existent workout', async () => {
      const result = await POST(`/workouts/non-existent-id/sets/${completeSetId}/complete`)
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 404 for non-existent set', async () => {
      const result = await POST(`/workouts/${completeWorkoutId}/sets/non-existent-set/complete`)
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 403 for workout owned by another user', async () => {
      await server.setAuth('standard')

      const result = await POST(`/workouts/${completeWorkoutId}/sets/${completeSetId}/complete`)
      expect(result.status).to.equal(403)
      expect(result.data.code).to.equal('FORBIDDEN')

      await server.setAuth('admin')
    })

    after(async () => {
      if (completeWorkoutId) {
        await PATCH(`/workouts/${completeWorkoutId}`, { action: 'complete', forceComplete: true })
      }
    })
  })

  describe('DELETE /workouts/:id', () => {
    let deleteWorkoutId

    beforeEach(async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      deleteWorkoutId = result.data.id
      // Complete it so we can create another one if needed
      await PATCH(`/workouts/${deleteWorkoutId}`, { action: 'complete', forceComplete: true })
    })

    it('should delete own workout', async () => {
      const result = await DELETE(`/workouts/${deleteWorkoutId}`)
      expect(result.status).to.equal(204)

      // Verify it's deleted
      const getResult = await GET(`/workouts/${deleteWorkoutId}`)
      expect(getResult.status).to.equal(404)
      expect(getResult.data.code).to.equal('NOT_FOUND')
    })

    it('should return 404 for non-existent workout', async () => {
      const result = await DELETE('/workouts/non-existent-id')
      expect(result.status).to.equal(404)
      expect(result.data.code).to.equal('NOT_FOUND')
    })

    it('should return 403 for workout owned by another user', async () => {
      await server.setAuth('standard')

      const result = await DELETE(`/workouts/${deleteWorkoutId}`)
      expect(result.status).to.equal(403)
      expect(result.data.code).to.equal('FORBIDDEN')

      await server.setAuth('admin')
    })
  })

  describe('Workout duration calculation', () => {
    let durationWorkoutId

    before(async () => {
      const result = await POST('/workouts', { planId: testPlanId })
      durationWorkoutId = result.data.id
    })

    it('should calculate duration for in-progress workout', async () => {
      // Wait a bit to accumulate some time
      await new Promise(resolve => setTimeout(resolve, 100))

      const result = await GET('/workouts')
      const workout = result.data.find(w => w.id === durationWorkoutId)
      expect(workout).to.exist
      expect(workout.duration).to.be.at.least(0)
    })

    it('should calculate correct duration after pause/resume', async () => {
      // Pause workout
      await PATCH(`/workouts/${durationWorkoutId}`, { action: 'pause' })

      // Wait while paused
      await new Promise(resolve => setTimeout(resolve, 100))

      // Resume
      await PATCH(`/workouts/${durationWorkoutId}`, { action: 'resume' })

      const result = await GET(`/workouts/${durationWorkoutId}`)
      expect(result.data.totalPausedMs).to.be.at.least(0)
    })

    after(async () => {
      if (durationWorkoutId) {
        await PATCH(`/workouts/${durationWorkoutId}`, { action: 'complete', forceComplete: true })
      }
    })
  })

  describe('Split day plans', () => {
    let splitPlanId
    const dayTypeByExerciseId = {}

    // Creates an exercise and adds it to the split plan for the given day type
    const addSplitExercise = async (name, sets, dayType) => {
      const exerciseId = await createExercise(name)
      dayTypeByExerciseId[exerciseId] = dayType
      await addPlanExercise(splitPlanId, { exerciseId, sets, minReps: 8, maxReps: 12, dayType })
    }

    before(async () => {
      const planResult = await createPlan('Split Test Plan')
      splitPlanId = planResult.data.id
      await addSplitExercise('Split Day A Exercise', 2, 'A')
      await addSplitExercise('Split Day B Exercise', 3, 'B')
      await addSplitExercise('Split Both Days Exercise', 1, 'BOTH')
    })

    it('should suggest day A when no workout was completed yet', async () => {
      const result = await GET(`/workouts/start-options?planId=${splitPlanId}`)
      expect(result.status).to.equal(200)
      expect(result.data).to.deep.equal({
        splitDaysEnabled: true,
        lastCompletedWorkout: null,
        suggestedDayType: 'A'
      })
    })

    it('should require a day type for split plans', async () => {
      const result = await POST('/workouts', { planId: splitPlanId })
      expect(result.status).to.equal(422)
      expect(result.data.code).to.equal('VALIDATION_FAILED')
      expect(result.data.fieldErrors).to.deep.equal({ dayType: 'REQUIRED' })
    })

    it('should build only sets of day A and both days', async () => {
      const result = await POST('/workouts', { planId: splitPlanId, dayType: 'A' })
      expect(result.status).to.equal(201)
      expect(result.data.dayType).to.equal('A')
      expect(result.data.sets).to.have.length(3)
      const setDayTypes = result.data.sets.map(set => dayTypeByExerciseId[set.exerciseId])
      expect(setDayTypes).to.have.members(['A', 'A', 'BOTH'])

      await PATCH(`/workouts/${result.data.id}`, { action: 'complete', forceComplete: true })
    })

    it('should suggest day B after a completed day A workout', async () => {
      const result = await GET(`/workouts/start-options?planId=${splitPlanId}`)
      expect(result.status).to.equal(200)
      expect(result.data.splitDaysEnabled).to.equal(true)
      expect(result.data.lastCompletedWorkout.dayType).to.equal('A')
      expect(result.data.suggestedDayType).to.equal('B')
    })
  })

  describe('Progress prefill after completion', () => {
    let progressPlanId

    before(async () => {
      const planResult = await createPlan('Progress Test Plan')
      progressPlanId = planResult.data.id
      await addPlanExercise(progressPlanId, {
        exerciseId: testExerciseId,
        sets: 1,
        minReps: 8,
        maxReps: 12
      })
    })

    it('should prefill weight and reps from the previous completed workout', async () => {
      const firstWorkout = await POST('/workouts', { planId: progressPlanId })
      const firstSetId = firstWorkout.data.sets[0].id
      expect(firstWorkout.data.sets[0].weight).to.equal(null)
      expect(firstWorkout.data.sets[0].reps).to.equal(null)

      await PATCH(`/workouts/${firstWorkout.data.id}/sets/${firstSetId}`, { weight: 52.5, reps: 10 })
      await POST(`/workouts/${firstWorkout.data.id}/sets/${firstSetId}/complete`)
      const completeResult = await PATCH(`/workouts/${firstWorkout.data.id}`, { action: 'complete' })
      expect(completeResult.status).to.equal(200)

      const secondWorkout = await POST('/workouts', { planId: progressPlanId })
      expect(secondWorkout.status).to.equal(201)
      expect(secondWorkout.data.sets[0].weight).to.equal(52.5)
      expect(secondWorkout.data.sets[0].reps).to.equal(10)

      await PATCH(`/workouts/${secondWorkout.data.id}`, { action: 'abandon' })
    })
  })

  describe('Decoupling from plans', () => {
    // Fills every set of the workout with values, completes the sets and the workout
    const finishWorkout = async (workout, weight, reps) => {
      for (const set of workout.sets) {
        await PATCH(`/workouts/${workout.id}/sets/${set.id}`, { weight, reps })
        await POST(`/workouts/${workout.id}/sets/${set.id}/complete`)
      }
      const result = await PATCH(`/workouts/${workout.id}`, { action: 'complete' })
      expect(result.status).to.equal(200)
    }

    const loadTrends = async (exerciseId) => {
      const exerciseTrend = await GET(`/stats/exercise-trend?exerciseId=${exerciseId}`)
      const muscleGroupTrend = await GET('/stats/muscle-group-trend?muscleGroup=GLUTES')
      expect(exerciseTrend.status).to.equal(200)
      expect(muscleGroupTrend.status).to.equal(200)
      return { exerciseTrend: exerciseTrend.data, muscleGroupTrend: muscleGroupTrend.data }
    }

    it('should keep workouts and statistics when the plan is deleted', async () => {
      const exerciseId = await createExercise('Decoupled Plan Exercise', ['GLUTES'])
      const plan = await createPlan('Decoupled Plan')
      await addPlanExercise(plan.data.id, { exerciseId, sets: 2, minReps: 8, maxReps: 12 })
      const completedWorkout = await POST('/workouts', { planId: plan.data.id })
      await finishWorkout(completedWorkout.data, 100, 8)
      const runningWorkout = await POST('/workouts', { planId: plan.data.id })
      const trendsBefore = await loadTrends(exerciseId)
      expect(trendsBefore.exerciseTrend.points).to.have.length(1)

      const deleted = await DELETE(`/plans/${plan.data.id}`)
      expect(deleted.status).to.equal(204)

      const result = await GET(`/workouts/${completedWorkout.data.id}`)
      expect(result.status).to.equal(200)
      expect(result.data.planId).to.equal(null)
      expect(result.data.planName).to.equal('Decoupled Plan')
      expect(result.data.sets.map(set => set.planExerciseId)).to.deep.equal([null, null])
      expect(result.data.sets.map(set => set.exercise.id)).to.deep.equal([exerciseId, exerciseId])
      expect(result.data.sets.map(set => set.weight)).to.deep.equal([100, 100])
      expect(await loadTrends(exerciseId)).to.deep.equal(trendsBefore)

      // A running workout of the deleted plan can still be finished
      await finishWorkout(runningWorkout.data, 105, 8)
      const finished = await GET(`/workouts/${runningWorkout.data.id}`)
      expect(finished.data.status).to.equal('COMPLETED')
      expect(finished.data.planId).to.equal(null)
      expect(finished.data.personalRecords).to.deep.equal([])
    })

    it('should keep workout sets when the plan exercise is removed', async () => {
      const removedExerciseId = await createExercise('Removed Plan Exercise')
      const plan = await createPlan('Plan Exercise Removal Plan')
      const removedPlanExercise = await addPlanExercise(plan.data.id, { exerciseId: removedExerciseId, sets: 1, minReps: 8, maxReps: 12 })
      await addPlanExercise(plan.data.id, { exerciseId: testExerciseId, sets: 1, minReps: 8, maxReps: 12, sortOrder: 1 })
      const workout = await POST('/workouts', { planId: plan.data.id })
      await finishWorkout(workout.data, 60, 10)

      const deleted = await DELETE(`/plans/${plan.data.id}/exercises/${removedPlanExercise.data.id}`)
      expect(deleted.status).to.equal(204)

      const result = await GET(`/workouts/${workout.data.id}`)
      expect(result.status).to.equal(200)
      expect(result.data.planId).to.equal(plan.data.id)
      const removedSet = result.data.sets.find(set => set.exerciseId === removedExerciseId)
      expect(removedSet.planExerciseId).to.equal(null)
      expect(removedSet.exercise.name).to.equal('Removed Plan Exercise')
      expect(removedSet.weight).to.equal(60)
      expect(removedSet.reps).to.equal(10)
      expect(removedSet.targetMinReps).to.equal(8)
      expect(removedSet.targetMaxReps).to.equal(12)
    })
  })
})
