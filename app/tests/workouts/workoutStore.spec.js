import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { icons } from '@schwarzentracker/ui-kit'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import { workoutServerUpdatedAt } from '../setup/handlers/workouts.js'
import workoutSnapshot from '../fixtures/workoutSnapshot.json'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import '../../src/session/currentUser.js'
import { getExercise } from '../../src/exercises/exerciseStore.js'
import { queryRows } from '../../src/offline/database.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { labelEntry } from '../../src/outbox/entryLabels.js'
import { getPlan } from '../../src/plans/planStore.js'
import { suggestedDayType } from '../../src/workouts/workoutMetrics.js'
import {
  completedSetsBetween, completedSetsOfExercises, completedWorkoutTimes, completedWorkoutsBetween, deleteWorkout, failedWorkoutIds, finishWorkout, finishedWorkoutCounts, getActiveWorkout, getWorkout, lastCompletedWorkoutOfPlan,
  listWorkouts, patchWorkoutExercise, patchWorkoutSet, pauseWorkout, resumeWorkout, startWorkout, trainedExerciseIds, workoutIdsUsingExercise
} from '../../src/workouts/workoutStore.js'

// Sets, exercises and their order changed during the workout are covered in workoutStructure.spec.js
const [abandonedPush, completedUpperA, completedWithoutPlan] = workoutSnapshot
const [systemPlan, ownPlan] = planSnapshot
const [benchPress, curls, legExtension] = exerciseSnapshot
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const startTime = '2026-12-11T09:00:00.000Z'
// After every workout of the snapshot
const later = '2027-01-01T00:00:00.000Z'
const minutesAfterStart = minutes => new Date(new Date(startTime).getTime() + minutes * 60000)

// Snapshot record as the store returns it: every set with its local exercise
async function withExercises (workout) {
  return { ...workout, sets: await Promise.all(workout.sets.map(async set => ({ ...set, exercise: await getExercise(set.exerciseId) }))) }
}

// Records the requests to one endpoint; answers like the default handler unless a response is given
function recordRequests (method, path, response) {
  const requests = []
  server.use(http[method](apiUrl(path), async ({ request, params }) => {
    requests.push({ params, body: request.method === 'DELETE' ? null : await request.clone().json() })
    return response?.()
  }))
  return requests
}

const failWith = (method, path, status, body = apiErrors.workoutSetValidationFailed) =>
  server.use(http[method](apiUrl(path), () => HttpResponse.json(body, { status })))

// The pull would replace the stored answer of a sender with the snapshot, so these runs end after the flush
async function syncWithoutPull () {
  server.use(http.get(apiUrl('/workouts/snapshot'), () => new HttpResponse(null, { status: 503 })))
  await expect(syncNow()).rejects.toThrow()
}

const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, parentId, payload, state }) => ({ kind, entityId, parentId, payload, state }))
const pick = (record, fields) => Object.fromEntries(fields.map(field => [field, record[field]]))
const withoutSets = workout => pick(workout, ['id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt', 'totalPausedMs', 'updatedAt'])
// Body fields of POST /workouts, of its sets and of its exercises
const workoutCreateFields = ['id', 'planId', 'planName', 'dayType', 'status', 'startedAt', 'completedAt', 'pausedAt', 'totalPausedMs']
const setCreateFields = ['id', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps', 'targetWeight', 'targetMinReps',
  'targetMaxReps', 'restSeconds', 'completedAt', 'unilateral', 'rightWeight', 'rightReps', 'leftCompletedAt', 'rightCompletedAt']
const workoutExerciseCreateFields = ['id', 'exerciseId', 'warmupRestSeconds']
const createBody = workout => ({
  ...pick(workout, workoutCreateFields),
  sets: workout.sets.map(set => pick(set, setCreateFields)),
  exercises: workout.exercises.map(workoutExercise => pick(workoutExercise, workoutExerciseCreateFields))
})
// getWorkout returns the workout exercises in no particular order
const exercisesById = workout => ({ ...workout, exercises: workout.exercises.toSorted((a, b) => a.id.localeCompare(b.id)) })
const prefilled = workout => workout.sets.map(({ exerciseId, setNumber, weight, reps }) => [exerciseId, setNumber, weight, reps])

// Starts a workout of the own plan at the start time
async function startOwnPlan (dayType) {
  vi.setSystemTime(startTime)
  return startWorkout(await getPlan(ownPlan.id), dayType)
}

// Every test starts with the stored snapshots of the server and the signed-in user
beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await syncNow()
})

// Cancels the retry a run with held entries scheduled
afterEach(async () => {
  await stopSync()
  vi.useRealTimers()
})

describe('Workout store', () => {
  describe('Reading', () => {
    it('lists the workouts newest first without sets, with their progress and completed sets per muscle group', async () => {
      const summary = (workout, setsDone, muscleSets) => ({ ...withoutSets(workout), setsDone, setsTotal: workout.sets.length, muscleSets })

      expect(await listWorkouts()).toEqual([
        summary(abandonedPush, 1, { CHEST: 1, SHOULDERS: 1, TRICEPS: 1 }),
        summary(completedUpperA, 3, { CHEST: 3, SHOULDERS: 3, TRICEPS: 3 }),
        summary(completedWithoutPlan, 2, { BICEPS: 1, FOREARMS: 1, CHEST: 1, SHOULDERS: 1, TRICEPS: 1 })
      ])
    })

    it('reads one workout with its sets in order and the local exercise and null for a missing one', async () => {
      const workout = await getWorkout(completedUpperA.id)

      expect(workout).toEqual(await withExercises(completedUpperA))
      expect(workout.sets.map(set => set.exercise.name)).toEqual([benchPress.name, benchPress.name, benchPress.name, benchPress.name])
      expect(await getWorkout('missing')).toBe(null)
    })

    it('finds the newest completed workout of a plan', async () => {
      expect(await lastCompletedWorkoutOfPlan(ownPlan.id)).toEqual(withoutSets(completedUpperA))
      expect(await lastCompletedWorkoutOfPlan(systemPlan.id)).toBe(null)
    })

    it('suggests the other day than the last completed workout of the plan', async () => {
      expect(suggestedDayType(ownPlan.exercises, await lastCompletedWorkoutOfPlan(ownPlan.id))).toBe('B')
    })

    it('finds the workouts that use an exercise', async () => {
      expect((await workoutIdsUsingExercise(benchPress.id)).sort()).toEqual([abandonedPush.id, completedUpperA.id, completedWithoutPlan.id].sort())
      expect(await workoutIdsUsingExercise(legExtension.id)).toEqual([abandonedPush.id])
      expect(await workoutIdsUsingExercise('unused')).toEqual([])
    })

    it('reads the completed sets of completed workouts that ended before a time, newest workout first', async () => {
      const ids = sets => sets.map(set => set.id)
      const [upperOne, upperTwo, upperThree] = completedUpperA.sets
      const [oldCurls, oldBench] = completedWithoutPlan.sets

      expect(ids(await completedSetsOfExercises([benchPress.id, curls.id], startTime))).toEqual(ids([upperOne, upperTwo, upperThree, oldCurls, oldBench]))
      expect(ids(await completedSetsOfExercises([benchPress.id], completedUpperA.startedAt))).toEqual([oldBench.id])
      expect(await completedSetsOfExercises([legExtension.id], startTime)).toEqual([])
    })

    it('reads the completed sets of completed workouts that ended since a time with the workout completion, oldest first', async () => {
      const [upperOne, upperTwo, upperThree] = completedUpperA.sets
      const [oldCurls, oldBench] = completedWithoutPlan.sets
      const withCompletion = workout => set => ({ ...set, workoutCompletedAt: workout.completedAt })
      const oneMsLater = timestamp => new Date(new Date(timestamp).getTime() + 1).toISOString()

      // The open set of the completed workout and the sets of the abandoned one do not count
      expect(await completedSetsBetween('2026-11-01T00:00:00.000Z', later)).toEqual([
        ...[oldCurls, oldBench].map(withCompletion(completedWithoutPlan)),
        ...[upperOne, upperTwo, upperThree].map(withCompletion(completedUpperA))
      ])
      expect((await completedSetsBetween(completedUpperA.completedAt, later)).map(set => set.id)).toEqual([upperOne.id, upperTwo.id, upperThree.id])
      expect(await completedSetsBetween(oneMsLater(completedUpperA.completedAt), later)).toEqual([])
      // The end is excluded
      expect((await completedSetsBetween('2026-11-01T00:00:00.000Z', completedUpperA.completedAt)).map(set => set.id)).toEqual([oldCurls.id, oldBench.id])
    })

    it('reads the completed workouts that ended in a time range, oldest first', async () => {
      expect(await completedWorkoutsBetween('2026-11-01T00:00:00.000Z', later)).toEqual([withoutSets(completedWithoutPlan), withoutSets(completedUpperA)])
      expect(await completedWorkoutsBetween(completedUpperA.completedAt, later)).toEqual([withoutSets(completedUpperA)])
      expect(await completedWorkoutsBetween('2026-11-01T00:00:00.000Z', completedUpperA.completedAt)).toEqual([withoutSets(completedWithoutPlan)])
    })

    it('lists the times of the completed workouts, oldest first', async () => {
      expect(await completedWorkoutTimes()).toEqual([completedWithoutPlan.completedAt, completedUpperA.completedAt])
    })

    it('counts the completed and abandoned workouts, in total and since a time', async () => {
      await startOwnPlan('A')

      expect(await finishedWorkoutCounts(completedUpperA.startedAt)).toEqual({
        total: 3,
        recent: workoutSnapshot.filter(workout => workout.startedAt >= completedUpperA.startedAt).length
      })
      expect(await finishedWorkoutCounts('2100-01-01T00:00:00.000Z')).toEqual({ total: 3, recent: 0 })
    })

    it('lists the exercises with a completed set in a completed workout, latest trained first', async () => {
      // Leg extension has a completed set only in the abandoned workout
      expect(await trainedExerciseIds()).toEqual([benchPress.id, curls.id])
    })

    it('leaves the completed sets of a running workout out of the statistics', async () => {
      const workout = await startOwnPlan('A')
      await patchWorkoutSet(workout.sets[0], { completedAt: minutesAfterStart(5).toISOString() })

      expect((await completedSetsBetween(completedUpperA.completedAt, later)).map(set => set.workoutId)).not.toContain(workout.id)
      expect(await completedWorkoutsBetween(completedUpperA.completedAt, later)).toEqual([withoutSets(completedUpperA)])
    })

    it('has no active workout without a running one', async () => {
      expect(await getActiveWorkout()).toBe(null)
    })
  })

  describe('Start', () => {
    it('stores a running workout with the prefilled sets of day A and enqueues the full body', async () => {
      const workout = await startOwnPlan('A')

      expect(workout.id).toMatch(uuidPattern)
      expect(workout).toMatchObject({
        planId: ownPlan.id,
        planName: ownPlan.name,
        dayType: 'A',
        status: 'IN_PROGRESS',
        startedAt: startTime,
        completedAt: null,
        pausedAt: null,
        totalPausedMs: 0,
        updatedAt: startTime
      })
      // Sets 1–3 from the last completed workout of the plan exercise, the open set 4 there does not count (#15)
      expect(prefilled(workout)).toEqual([
        [benchPress.id, 1, 80, 8], [benchPress.id, 2, 82.5, 6], [benchPress.id, 3, 82.5, 5], [benchPress.id, 4, 82.5, 8]
      ])
      expect(workout.sets[0]).toEqual({
        id: expect.stringMatching(uuidPattern),
        workoutId: workout.id,
        planExerciseId: ownPlan.exercises[0].id,
        exerciseId: benchPress.id,
        setNumber: 1,
        sortOrder: 0,
        weight: 80,
        reps: 8,
        targetWeight: 82.5,
        targetMinReps: 6,
        targetMaxReps: 8,
        restSeconds: 150,
        completedAt: null,
        unilateral: false,
        rightWeight: null,
        rightReps: null,
        leftCompletedAt: null,
        rightCompletedAt: null,
        updatedAt: startTime,
        exercise: await getExercise(benchPress.id)
      })
      // Own warm-up rest of the plan exercise of day A
      expect(workout.exercises).toEqual([{
        id: expect.stringMatching(uuidPattern),
        workoutId: workout.id,
        exerciseId: benchPress.id,
        warmupRestSeconds: 60,
        warmupCompletedAt: null,
        updatedAt: startTime
      }])
      expect(await getWorkout(workout.id)).toEqual(workout)
      expect(await getActiveWorkout()).toEqual(workout)

      expect(await outboxEntries()).toEqual([{
        kind: 'workoutCreate',
        entityId: workout.id,
        parentId: null,
        state: 'pending',
        payload: createBody(workout)
      }])
    })

    it('prefills day B from the same exercise and the targets, ignoring abandoned workouts', async () => {
      const workout = await startOwnPlan('B')

      expect(prefilled(workout)).toEqual([
        [curls.id, 1, 12.5, 10], [curls.id, 2, null, 12], [curls.id, 3, null, 12],
        [benchPress.id, 1, 80, 8], [benchPress.id, 2, 82.5, 6], [benchPress.id, 3, 82.5, 5]
      ])
      expect(workout.sets.map(set => set.restSeconds)).toEqual([90, 90, 90, 180, 180, 180])
      expect(workout.sets.map(set => set.sortOrder)).toEqual([0, 1, 2, 3, 4, 5])
      // Without an own warm-up rest the rest between two sets of the plan exercise of the day counts
      expect(workout.exercises.map(({ exerciseId, warmupRestSeconds }) => [exerciseId, warmupRestSeconds])).toEqual([[curls.id, 90], [benchPress.id, 180]])
      expect(exercisesById(await getWorkout(workout.id))).toEqual(exercisesById(workout))
    })

    it('takes all exercises of a plan without days', async () => {
      const workout = await startWorkout(await getPlan(systemPlan.id), null)

      expect(workout.dayType).toBe(null)
      expect(prefilled(workout)).toEqual([
        [benchPress.id, 1, 80, 8], [benchPress.id, 2, 82.5, 6], [benchPress.id, 3, 82.5, 5], [legExtension.id, 1, 100, 8], [legExtension.id, 2, 100, 8]
      ])
    })

    it('prefills weight 0 of the last completed workout', async () => {
      const first = await startOwnPlan('A')
      await patchWorkoutSet(first.sets[0], { weight: 0, reps: 10, completedAt: minutesAfterStart(5).toISOString() })
      vi.setSystemTime(minutesAfterStart(60))
      await finishWorkout(first, 'COMPLETED')
      vi.setSystemTime(minutesAfterStart(120))

      const second = await startWorkout(await getPlan(ownPlan.id), 'A')

      expect(prefilled(second)[0]).toEqual([benchPress.id, 1, 0, 10])
    })

    it('sends the body and stores the server record', async () => {
      const requests = recordRequests('post', '/workouts')
      const workout = await startOwnPlan('A')

      await syncWithoutPull()

      expect(requests[0].body).toEqual(createBody(workout))
      expect(requests[0].body.sets).toHaveLength(4)
      expect(requests[0].body.exercises).toHaveLength(1)
      const stored = await getWorkout(workout.id)
      expect([stored.updatedAt, ...stored.sets.map(set => set.updatedAt), ...stored.exercises.map(workoutExercise => workoutExercise.updatedAt)])
        .toEqual(Array(6).fill(workoutServerUpdatedAt))
      expect(stored.exercises).toEqual([{ ...workout.exercises[0], updatedAt: workoutServerUpdatedAt }])
      expect(await listEntries()).toEqual([])
    })
  })

  describe('Pause, resume and finish', () => {
    it('pauses with the device time and merges pause and resume into one patch with the pause time', async () => {
      const workout = await startOwnPlan('A')
      vi.setSystemTime(minutesAfterStart(10))

      await pauseWorkout(workout)

      expect(workout).toMatchObject({ status: 'PAUSED', pausedAt: minutesAfterStart(10).toISOString() })
      expect(await getWorkout(workout.id)).toEqual(workout)

      vi.setSystemTime(minutesAfterStart(13))
      await resumeWorkout(workout)

      expect(workout).toMatchObject({ status: 'IN_PROGRESS', pausedAt: null, totalPausedMs: 180000 })
      expect(await getWorkout(workout.id)).toEqual(workout)
      expect((await outboxEntries()).slice(1)).toEqual([{
        kind: 'workoutPatch', entityId: workout.id, parentId: null, state: 'pending', payload: { status: 'IN_PROGRESS', pausedAt: null, totalPausedMs: 180000 }
      }])
    })

    it('completes a paused workout and counts the running pause', async () => {
      const workout = await startOwnPlan('A')
      vi.setSystemTime(minutesAfterStart(30))
      await pauseWorkout(workout)
      vi.setSystemTime(minutesAfterStart(35))

      await finishWorkout(workout, 'COMPLETED')

      const fields = { status: 'COMPLETED', completedAt: minutesAfterStart(35).toISOString(), pausedAt: null, totalPausedMs: 300000 }
      expect(workout).toMatchObject(fields)
      expect(await getActiveWorkout()).toBe(null)
      expect((await outboxEntries())[1].payload).toEqual(fields)
    })

    it('counts no negative pause when the device clock went back during the pause', async () => {
      const workout = await startOwnPlan('A')
      vi.setSystemTime(minutesAfterStart(10))
      await pauseWorkout(workout)
      vi.setSystemTime(minutesAfterStart(8))

      await resumeWorkout(workout)
      await pauseWorkout(workout)
      vi.setSystemTime(minutesAfterStart(5))
      await finishWorkout(workout, 'COMPLETED')

      expect(workout.totalPausedMs).toBe(0)
      expect((await outboxEntries())[1].payload).toMatchObject({ totalPausedMs: 0 })
    })

    it('abandons a running workout', async () => {
      const workout = await startOwnPlan('A')
      vi.setSystemTime(minutesAfterStart(20))

      await finishWorkout(workout, 'ABANDONED')

      expect((await getWorkout(workout.id))).toMatchObject({ status: 'ABANDONED', completedAt: minutesAfterStart(20).toISOString(), pausedAt: null, totalPausedMs: 0 })
    })

    it('sends the patch and stores the server record', async () => {
      const requests = recordRequests('patch', '/workouts/:id')
      vi.setSystemTime(startTime)
      const workout = await getWorkout(completedUpperA.id)

      await finishWorkout(workout, 'ABANDONED')
      await syncWithoutPull()

      expect(requests).toEqual([{
        params: { id: completedUpperA.id },
        body: { status: 'ABANDONED', completedAt: startTime, pausedAt: null, totalPausedMs: 120000 }
      }])
      expect(await getWorkout(completedUpperA.id)).toEqual({ ...workout, updatedAt: workoutServerUpdatedAt })
    })
  })

  describe('Sets', () => {
    it('mutates the set and merges its changes into one entry with the workout as parent', async () => {
      const workout = await getWorkout(completedUpperA.id)
      const set = workout.sets[3]

      await patchWorkoutSet(set, { weight: 85 })
      await patchWorkoutSet(set, { reps: 6, completedAt: startTime })
      await patchWorkoutSet(workout.sets[0], { completedAt: null })

      expect(set).toMatchObject({ weight: 85, reps: 6, completedAt: startTime })
      expect(await getWorkout(completedUpperA.id)).toEqual(workout)
      expect(await outboxEntries()).toEqual([
        { kind: 'workoutSetPatch', entityId: set.id, parentId: completedUpperA.id, payload: { weight: 85, reps: 6, completedAt: startTime }, state: 'pending' },
        { kind: 'workoutSetPatch', entityId: workout.sets[0].id, parentId: completedUpperA.id, payload: { completedAt: null }, state: 'pending' }
      ])
    })

    it('sends the merged fields under the workout and stores the server record', async () => {
      const requests = recordRequests('patch', '/workouts/:id/sets/:setId')
      const workout = await getWorkout(completedUpperA.id)
      await patchWorkoutSet(workout.sets[3], { weight: 85 })
      await patchWorkoutSet(workout.sets[3], { reps: 7 })

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: completedUpperA.id, setId: workout.sets[3].id }, body: { weight: 85, reps: 7 } }])
      expect((await getWorkout(completedUpperA.id)).sets[3]).toEqual({ ...workout.sets[3], updatedAt: workoutServerUpdatedAt })
    })

    it('keeps the device state while another write of the workout waits', async () => {
      server.use(http.patch(apiUrl('/workouts/:id/sets/:setId'), ({ params }) => params.setId === completedUpperA.sets[1].id
        ? new HttpResponse(null, { status: 503 })
        : undefined))
      const workout = await getWorkout(completedUpperA.id)
      await patchWorkoutSet(workout.sets[0], { reps: 9 })
      await patchWorkoutSet(workout.sets[1], { reps: 7 })

      await syncNow()

      expect(await getWorkout(completedUpperA.id)).toEqual(workout)
      expect((await outboxEntries()).map(entry => entry.entityId)).toEqual([completedUpperA.sets[1].id])
    })

    it('holds set writes while the create of the workout is held back and sends them afterwards', async () => {
      server.use(http.post(apiUrl('/workouts'), () => new HttpResponse(null, { status: 503 }), { once: true }))
      const requests = recordRequests('patch', '/workouts/:id/sets/:setId')
      const workout = await startOwnPlan('A')
      await patchWorkoutSet(workout.sets[0], { completedAt: startTime })

      await syncNow()

      expect(requests).toEqual([])
      expect((await outboxEntries()).map(entry => entry.kind)).toEqual(['workoutCreate', 'workoutSetPatch'])

      await syncWithoutPull()

      expect(requests.map(request => request.params)).toEqual([{ id: workout.id, setId: workout.sets[0].id }])
      expect(await listEntries()).toEqual([])
    })

    it('marks the workout as failed when the server rejects a set write', async () => {
      failWith('patch', '/workouts/:id/sets/:setId', 422)
      const workout = await getWorkout(completedUpperA.id)
      await patchWorkoutSet(workout.sets[0], { weight: 80.25 })

      await syncNow()

      expect(await listEntries()).toEqual([expect.objectContaining({ state: 'failed', errorStatus: 422, errorCode: 'VALIDATION_FAILED' })])
      expect(await failedWorkoutIds()).toEqual(new Set([completedUpperA.id]))
    })
  })

  describe('Delete', () => {
    it('removes the workout with its sets, drops their open writes and enqueues the delete with the plan name', async () => {
      const workout = await getWorkout(completedUpperA.id)
      await patchWorkoutSet(workout.sets[0], { reps: 9 })
      await finishWorkout(workout, 'ABANDONED')

      await deleteWorkout(workout)

      expect(await getWorkout(completedUpperA.id)).toBe(null)
      expect(await queryRows('SELECT id FROM workoutSets WHERE workoutId = ?', [completedUpperA.id])).toEqual([])
      expect((await outboxEntries()).map(({ kind, payload }) => [kind, payload.name])).toEqual([
        ['workoutPatch', undefined], ['workoutDelete', completedUpperA.planName]
      ])
    })

    it.each([
      ['204', () => new HttpResponse(null, { status: 204 })],
      ['404, the workout is gone already', () => HttpResponse.json(apiErrors.workoutNotFound, { status: 404 })]
    ])('treats %s as done', async (label, response) => {
      const requests = recordRequests('delete', '/workouts/:id', response)
      await deleteWorkout(await getWorkout(completedUpperA.id))

      await syncNow()

      expect(requests).toEqual([{ params: { id: completedUpperA.id }, body: null }])
      expect(await listEntries()).toEqual([])
    })

    it('keeps other server errors as failed', async () => {
      failWith('delete', '/workouts/:id', 403, apiErrors.exerciseForbidden)
      await deleteWorkout(await getWorkout(completedUpperA.id))

      await syncNow()

      expect(await listEntries()).toEqual([expect.objectContaining({ kind: 'workoutDelete', state: 'failed', errorStatus: 403 })])
      expect(await failedWorkoutIds()).toEqual(new Set([completedUpperA.id]))
    })

    it('does not store the answer of a create whose workout was deleted on the device', async () => {
      const workout = await startOwnPlan('A')
      await deleteWorkout(workout)

      await syncNow()

      expect(await getWorkout(workout.id)).toBe(null)
      expect(await listEntries()).toEqual([])
    })
  })

  describe('Pull', () => {
    it('replaces the stored workouts and sets with the snapshot', async () => {
      const changed = { ...completedUpperA, planName: 'Oberkörper', sets: [completedUpperA.sets[0]] }
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([changed])))

      await syncNow()

      expect(await listWorkouts()).toEqual([expect.objectContaining({ id: completedUpperA.id, planName: 'Oberkörper', setsTotal: 1 })])
      expect(await queryRows('SELECT id FROM workoutSets')).toEqual([{ id: completedUpperA.sets[0].id }])
    })

    it.each([
      ['a pending patch of a set', 'patch', '/workouts/:id/sets/:setId', 503, async (workout) => {
        await patchWorkoutSet(workout.sets[0], { reps: 9 })
        return workout
      }],
      ['a failed patch of the workout', 'patch', '/workouts/:id', 422, async (workout) => {
        await finishWorkout(workout, 'ABANDONED')
        return workout
      }],
      ['a pending delete of the workout', 'delete', '/workouts/:id', 503, async (workout) => {
        await deleteWorkout(workout)
        return null
      }]
    ])('keeps the device state of a workout with %s', async (label, method, path, status, write) => {
      failWith(method, path, status)
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([{ ...completedUpperA, planName: 'Server', sets: [] }])))
      const deviceState = await write(await getWorkout(completedUpperA.id))

      await syncNow()

      expect(await getWorkout(completedUpperA.id)).toEqual(deviceState)
      expect(await outboxEntries()).toHaveLength(1)
    })

    it('keeps an unsent new workout', async () => {
      failWith('post', '/workouts', 503)
      const workout = await startOwnPlan('B')

      await syncNow()

      expect(exercisesById(await getWorkout(workout.id))).toEqual(exercisesById(workout))
    })

    it('keeps the sets of an exercise that is not stored anymore', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json(exerciseSnapshot.filter(exercise => exercise.id !== curls.id))))

      await syncNow()

      expect((await getWorkout(completedWithoutPlan.id)).sets.map(set => set.exercise?.name ?? null)).toEqual([null, benchPress.name])
    })
  })

  describe('Labels', () => {
    const labels = async () => Promise.all((await listEntries()).map(labelEntry))

    it('labels workout entries with the plan name, set entries with exercise and set number and workout exercise entries with the exercise', async () => {
      const workout = await startOwnPlan('B')
      await patchWorkoutSet(workout.sets[1], { completedAt: startTime })
      await pauseWorkout(workout)
      await patchWorkoutExercise(workout.exercises[1], { warmupCompletedAt: startTime })

      expect(await labels()).toEqual([
        { domain: 'workouts', title: ownPlan.name, action: 'unsent.actions.workoutCreate', icon: icons.tracker.workout },
        { domain: 'workouts', title: `${curls.name} · Satz 2`, action: 'unsent.actions.workoutSetPatch', icon: icons.action.edit },
        { domain: 'workouts', title: ownPlan.name, action: 'unsent.actions.workoutPatch', icon: icons.action.edit },
        { domain: 'workouts', title: benchPress.name, action: 'unsent.actions.workoutExercisePatch', icon: icons.action.edit }
      ])
    })

    it('labels a set of an exercise that is not stored as unknown exercise', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json(exerciseSnapshot.filter(exercise => exercise.id !== curls.id))))
      await syncNow()
      await patchWorkoutSet((await getWorkout(completedWithoutPlan.id)).sets[0], { reps: 11 })

      expect(await labels()).toEqual([
        { domain: 'workouts', title: 'Unbekannte Übung · Satz 1', action: 'unsent.actions.workoutSetPatch', icon: icons.action.edit }
      ])
    })

    it('labels the entries of a deleted workout with the name of its delete', async () => {
      const workout = await getWorkout(abandonedPush.id)
      await finishWorkout(workout, 'COMPLETED')
      await deleteWorkout(workout)

      expect(await labels()).toEqual([
        { domain: 'workouts', title: abandonedPush.planName, action: 'unsent.actions.workoutPatch', icon: icons.action.edit },
        { domain: 'workouts', title: abandonedPush.planName, action: 'unsent.actions.workoutDelete', icon: icons.action.delete }
      ])
    })
  })
})
