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
import { exerciseGroups } from '../../src/workouts/workoutMetrics.js'
import {
  deleteWorkout, failedWorkoutIds, getWorkout, patchWorkoutExercise, patchWorkoutSet, startWorkout
} from '../../src/workouts/workoutStore.js'

// The workout exercises (warm-up per exercise) of the workout store; the create with them and the label
// of a stored exercise are covered in workoutStore.spec.js
const [abandonedPush, completedUpperA] = workoutSnapshot
const ownPlan = planSnapshot[1]
const [benchPress, , legExtension] = exerciseSnapshot
const startTime = '2026-12-11T09:00:00.000Z'
const minutesAfterStart = minutes => new Date(new Date(startTime).getTime() + minutes * 60000)

// Snapshot record as the store returns it: every set with its local exercise
async function withExercises (workout) {
  return { ...workout, sets: await Promise.all(workout.sets.map(async set => ({ ...set, exercise: await getExercise(set.exerciseId) }))) }
}

const byId = (a, b) => a.id.localeCompare(b.id)

// getWorkout returns the workout exercises in no particular order: sorted by id here, like the snapshot fixture
async function readWorkout (id) {
  const workout = await getWorkout(id)
  workout.exercises.sort(byId)
  return workout
}

// Records the requests to one endpoint; answers like the default handler
function recordRequests (method, path) {
  const requests = []
  server.use(http[method](apiUrl(path), async ({ request, params }) => {
    requests.push({ params, body: await request.clone().json() })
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
const storedWorkoutExerciseIds = async () => (await queryRows('SELECT id FROM workoutExercises ORDER BY id')).map(row => row.id)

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

describe('Workout store: workout exercises', () => {
  describe('Reading', () => {
    it('reads the exercises of a workout, which the groups find by their exercise', async () => {
      const workout = await readWorkout(abandonedPush.id)

      expect(workout).toEqual(await withExercises(abandonedPush))
      expect(workout.exercises.map(workoutExercise => workoutExercise.exerciseId)).toEqual([benchPress.id, legExtension.id])
      expect(exerciseGroups(workout.sets, workout.exercises).map(group => group.workoutExercise)).toEqual(workout.exercises)
    })

    it('reads a workout that was started before the warm-up was stored without exercises', async () => {
      const workout = await getWorkout(completedUpperA.id)

      expect(workout.exercises).toEqual([])
      expect(exerciseGroups(workout.sets, workout.exercises).map(group => group.workoutExercise)).toEqual([null])
    })
  })

  describe('Patch', () => {
    it('mutates the workout exercise and merges its changes into one entry with the workout as parent', async () => {
      const workout = await startOwnPlan('B')
      const [curlsWarmup, benchWarmup] = workout.exercises
      vi.setSystemTime(minutesAfterStart(2))

      await patchWorkoutExercise(curlsWarmup, { warmupCompletedAt: minutesAfterStart(1).toISOString() })
      await patchWorkoutExercise(curlsWarmup, { warmupCompletedAt: minutesAfterStart(2).toISOString() })
      await patchWorkoutExercise(benchWarmup, { warmupCompletedAt: null })

      expect(curlsWarmup).toMatchObject({ warmupCompletedAt: minutesAfterStart(2).toISOString(), updatedAt: minutesAfterStart(2).toISOString() })
      expect(await readWorkout(workout.id)).toEqual({ ...workout, exercises: workout.exercises.toSorted(byId) })
      expect((await outboxEntries()).slice(1)).toEqual([
        { kind: 'workoutExercisePatch', entityId: curlsWarmup.id, parentId: workout.id, payload: { warmupCompletedAt: minutesAfterStart(2).toISOString() }, state: 'pending' },
        { kind: 'workoutExercisePatch', entityId: benchWarmup.id, parentId: workout.id, payload: { warmupCompletedAt: null }, state: 'pending' }
      ])
    })

    it('sends the change under the workout and stores the server record', async () => {
      const requests = recordRequests('patch', '/workouts/:id/exercises/:workoutExerciseId')
      const workout = await readWorkout(abandonedPush.id)
      const [benchWarmup, legWarmup] = workout.exercises

      await patchWorkoutExercise(legWarmup, { warmupCompletedAt: startTime })
      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: abandonedPush.id, workoutExerciseId: legWarmup.id }, body: { warmupCompletedAt: startTime } }])
      expect((await readWorkout(abandonedPush.id)).exercises).toEqual([benchWarmup, { ...legWarmup, updatedAt: workoutServerUpdatedAt }])
      expect(await listEntries()).toEqual([])
    })

    it('keeps the device state while another write of the workout waits', async () => {
      failWith('patch', '/workouts/:id/sets/:setId', 503)
      const workout = await readWorkout(abandonedPush.id)
      await patchWorkoutExercise(workout.exercises[0], { warmupCompletedAt: null })
      await patchWorkoutSet(workout.sets[1], { reps: 7 })

      await syncNow()

      expect(await readWorkout(abandonedPush.id)).toEqual(workout)
      expect((await outboxEntries()).map(entry => entry.kind)).toEqual(['workoutSetPatch'])
    })

    it('holds the write while the create of the workout is held back and sends it afterwards', async () => {
      server.use(http.post(apiUrl('/workouts'), () => new HttpResponse(null, { status: 503 }), { once: true }))
      const requests = recordRequests('patch', '/workouts/:id/exercises/:workoutExerciseId')
      const workout = await startOwnPlan('A')
      await patchWorkoutExercise(workout.exercises[0], { warmupCompletedAt: startTime })

      await syncNow()

      expect(requests).toEqual([])
      expect((await outboxEntries()).map(entry => entry.kind)).toEqual(['workoutCreate', 'workoutExercisePatch'])

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: workout.id, workoutExerciseId: workout.exercises[0].id }, body: { warmupCompletedAt: startTime } }])
      expect((await getWorkout(workout.id)).exercises).toEqual([{ ...workout.exercises[0], updatedAt: workoutServerUpdatedAt }])
      expect(await listEntries()).toEqual([])
    })

    it('marks the workout as failed when the server rejects the write', async () => {
      failWith('patch', '/workouts/:id/exercises/:workoutExerciseId', 404, apiErrors.workoutNotFound)
      const workout = await readWorkout(abandonedPush.id)
      await patchWorkoutExercise(workout.exercises[1], { warmupCompletedAt: startTime })

      await syncNow()

      expect(await listEntries()).toEqual([expect.objectContaining({ kind: 'workoutExercisePatch', state: 'failed', errorStatus: 404, errorCode: 'NOT_FOUND' })])
      expect(await failedWorkoutIds()).toEqual(new Set([abandonedPush.id]))
    })
  })

  describe('Delete', () => {
    it('removes the exercises of the workout and drops their open writes', async () => {
      const workout = await readWorkout(abandonedPush.id)
      await patchWorkoutExercise(workout.exercises[1], { warmupCompletedAt: startTime })

      await deleteWorkout(workout)

      expect(await storedWorkoutExerciseIds()).toEqual([])
      expect((await outboxEntries()).map(entry => entry.kind)).toEqual(['workoutDelete'])
    })
  })

  describe('Pull', () => {
    it('replaces the stored workout exercises with the snapshot', async () => {
      const [benchWarmup, legWarmup] = abandonedPush.exercises
      const changed = { ...abandonedPush, exercises: [{ ...legWarmup, warmupCompletedAt: startTime }] }
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([changed, completedUpperA])))

      expect(await storedWorkoutExerciseIds()).toEqual([benchWarmup.id, legWarmup.id])

      await syncNow()

      expect((await readWorkout(abandonedPush.id)).exercises).toEqual(changed.exercises)
      expect(await storedWorkoutExerciseIds()).toEqual([legWarmup.id])
    })

    it('keeps the device state of a workout with a pending patch of a workout exercise', async () => {
      failWith('patch', '/workouts/:id/exercises/:workoutExerciseId', 503)
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([{ ...abandonedPush, planName: 'Server', sets: [], exercises: [] }])))
      const workout = await readWorkout(abandonedPush.id)
      await patchWorkoutExercise(workout.exercises[1], { warmupCompletedAt: startTime })

      await syncNow()

      expect(await readWorkout(abandonedPush.id)).toEqual(workout)
      expect(await outboxEntries()).toHaveLength(1)
    })
  })

  describe('Labels', () => {
    const labels = async () => Promise.all((await listEntries()).map(labelEntry))

    it('labels the entries of an exercise that is not stored as unknown exercise', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json(exerciseSnapshot.filter(exercise => exercise.id !== legExtension.id))))
      await syncNow()
      await patchWorkoutExercise((await readWorkout(abandonedPush.id)).exercises[1], { warmupCompletedAt: startTime })

      expect(await labels()).toEqual([
        { domain: 'workouts', title: 'Unbekannte Übung', action: 'unsent.actions.workoutExercisePatch', icon: icons.action.edit }
      ])
    })
  })
})
