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
  addWorkoutExercise, addWorkoutSet, failedWorkoutIds, getWorkout, patchWorkoutExercise, patchWorkoutSet, pauseWorkout, removeWorkoutExercise, removeWorkoutSet,
  reorderWorkoutExercises, startWorkout
} from '../../src/workouts/workoutStore.js'

// The structure of a running workout in the workout store: sets and exercises added and removed, the order of the exercises
const [abandonedPush, completedUpperA] = workoutSnapshot
const ownPlan = planSnapshot[1]
const [benchPress, curls, legExtension] = exerciseSnapshot
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/
const startTime = '2026-12-11T09:00:00.000Z'

// Records the requests to one endpoint; answers like the default handler
function recordRequests (method, path) {
  const requests = []
  server.use(http[method](apiUrl(path), async ({ request, params }) => {
    requests.push({ params, body: request.method === 'DELETE' ? null : await request.clone().json() })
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

const payloadsOf = async kind => (await listEntries()).filter(entry => entry.kind === kind).map(entry => entry.payload)
const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, parentId, payload, state }) => ({ kind, entityId, parentId, payload, state }))
const pick = (record, fields) => Object.fromEntries(fields.map(field => [field, record[field]]))
// Body fields of a set and of a workout exercise in a create
const setCreateFields = ['id', 'planExerciseId', 'exerciseId', 'setNumber', 'sortOrder', 'weight', 'reps', 'targetWeight', 'targetMinReps',
  'targetMaxReps', 'restSeconds', 'completedAt', 'unilateral', 'rightWeight', 'rightReps', 'leftCompletedAt', 'rightCompletedAt']
const workoutExerciseCreateFields = ['id', 'exerciseId', 'warmupRestSeconds']
// getWorkout returns the workout exercises in no particular order
const exercisesById = workout => ({ ...workout, exercises: workout.exercises.toSorted((a, b) => a.id.localeCompare(b.id)) })
const groupOf = (workout, exercise) => exerciseGroups(workout.sets, workout.exercises).find(group => group.exerciseId === exercise.id)
const setOrder = workout => workout.sets.map(({ exerciseId, setNumber, sortOrder }) => [exerciseId, setNumber, sortOrder])
const serverRecord = record => ({ ...record, updatedAt: workoutServerUpdatedAt })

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

describe('Workout structure', () => {
  describe('Add a set', () => {
    it('adds a set with the values and the sortOrder of the last set of the exercise and enqueues its create under the workout', async () => {
      vi.setSystemTime(startTime)
      const workout = await getWorkout(completedUpperA.id)
      const last = workout.sets[3]

      const set = await addWorkoutSet(workout, groupOf(workout, benchPress))

      expect(set).toEqual({ ...last, id: expect.stringMatching(uuidPattern), setNumber: 5, completedAt: null, updatedAt: startTime })
      expect(set.exercise).toEqual(await getExercise(benchPress.id))
      expect(workout.sets.at(-1)).toBe(set)
      expect(await getWorkout(completedUpperA.id)).toEqual(workout)
      expect(await outboxEntries()).toEqual([
        { kind: 'workoutSetCreate', entityId: set.id, parentId: completedUpperA.id, payload: pick(set, setCreateFields), state: 'pending' }
      ])
    })

    it('keeps an earlier exercise in its place when its sets from the plan are removed after a set was added', async () => {
      const workout = await startOwnPlan('B')
      const planSets = workout.sets.slice(0, 3)

      const set = await addWorkoutSet(workout, groupOf(workout, curls))

      expect([set.setNumber, set.sortOrder]).toEqual([4, 2])
      expect(workout.sets.indexOf(set)).toBe(3)

      for (const planSet of planSets) {
        await removeWorkoutSet(workout, planSet)
      }

      expect(setOrder(workout)).toEqual([[curls.id, 1, 2], [benchPress.id, 1, 3], [benchPress.id, 2, 4], [benchPress.id, 3, 5]])
      expect(exercisesById(await getWorkout(workout.id))).toEqual(exercisesById(workout))
    })

    it('sends the set under the workout and stores the answered workout', async () => {
      const requests = recordRequests('post', '/workouts/:id/sets')
      const workout = await getWorkout(completedUpperA.id)
      const set = await addWorkoutSet(workout, groupOf(workout, benchPress))

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: completedUpperA.id }, body: pick(set, setCreateFields) }])
      expect(await getWorkout(completedUpperA.id)).toEqual({ ...serverRecord(workout), sets: [...workout.sets.slice(0, 4), serverRecord(set)] })
      expect(await listEntries()).toEqual([])
    })

    it('keeps the device state while a later write of the workout waits', async () => {
      failWith('patch', '/workouts/:id/sets/:setId', 503)
      const workout = await getWorkout(completedUpperA.id)
      const set = await addWorkoutSet(workout, groupOf(workout, benchPress))
      await patchWorkoutSet(set, { reps: 3 })

      await syncNow()

      expect(await getWorkout(completedUpperA.id)).toEqual(workout)
      expect((await outboxEntries()).map(entry => entry.kind)).toEqual(['workoutSetPatch'])
    })
  })

  describe('Remove a set', () => {
    it('removes the set, numbers the other sets of the exercise and enqueues the delete with exercise name and set number', async () => {
      const workout = await getWorkout(completedUpperA.id)
      const [first, second, third, fourth] = workout.sets

      await removeWorkoutSet(workout, second)

      expect(workout.sets).toEqual([first, third, fourth])
      expect(setOrder(workout)).toEqual([[benchPress.id, 1, 0], [benchPress.id, 2, 2], [benchPress.id, 3, 3]])
      expect(await getWorkout(completedUpperA.id)).toEqual(workout)
      expect(await outboxEntries()).toEqual([{
        kind: 'workoutSetDelete', entityId: second.id, parentId: completedUpperA.id, payload: { name: benchPress.name, setNumber: 2 }, state: 'pending'
      }])
    })

    it('leaves the sets of the other exercises as they are', async () => {
      const workout = await startOwnPlan('B')

      await removeWorkoutSet(workout, workout.sets[0])

      expect(setOrder(workout)).toEqual([[curls.id, 1, 1], [curls.id, 2, 2], [benchPress.id, 1, 3], [benchPress.id, 2, 4], [benchPress.id, 3, 5]])
      expect(exercisesById(await getWorkout(workout.id))).toEqual(exercisesById(workout))
    })

    it('drops the open writes of the set and keeps those of the other sets', async () => {
      const workout = await getWorkout(completedUpperA.id)
      const added = await addWorkoutSet(workout, groupOf(workout, benchPress))
      await patchWorkoutSet(workout.sets[0], { reps: 9 })
      await patchWorkoutSet(added, { reps: 3 })

      await removeWorkoutSet(workout, added)

      expect((await outboxEntries()).map(({ kind, entityId }) => [kind, entityId])).toEqual([
        ['workoutSetPatch', workout.sets[0].id], ['workoutSetDelete', added.id]
      ])
    })

    describe('of sets added offline', () => {
      const numbersOf = (record, exercise) => Object.fromEntries(groupOf(record, exercise).sets.map(set => [set.id, set.setNumber]))

      // The answer of a write that is the only open one is the whole workout as the server holds it
      async function serverState (workout) {
        await syncWithoutPull()
        await pauseWorkout(workout)
        await syncWithoutPull()
        const stored = await getWorkout(workout.id)
        expect(stored.updatedAt).toBe(workoutServerUpdatedAt)
        return stored
      }

      // Day B with its sets on the server
      async function syncedDayB () {
        const workout = await startOwnPlan('B')
        await syncWithoutPull()
        return workout
      }

      it('gives the create of a later set the lower number when the set before it was never sent', async () => {
        const requests = recordRequests('post', '/workouts/:id/sets')
        const workout = await syncedDayB()
        const removed = await addWorkoutSet(workout, groupOf(workout, curls))
        const kept = await addWorkoutSet(workout, groupOf(workout, curls))
        const other = await addWorkoutSet(workout, groupOf(workout, benchPress))

        await removeWorkoutSet(workout, removed)

        expect(kept.setNumber).toBe(4)
        expect((await outboxEntries()).map(({ kind, entityId, payload }) => [kind, entityId, payload.setNumber])).toEqual([
          ['workoutSetCreate', kept.id, 4], ['workoutSetCreate', other.id, 4], ['workoutSetDelete', removed.id, 4]
        ])

        const stored = await serverState(workout)

        expect(requests.map(request => [request.body.id, request.body.setNumber])).toEqual([[kept.id, 4], [other.id, 4]])
        expect(Object.values(numbersOf(stored, curls))).toEqual([1, 2, 3, 4])
        expect(numbersOf(stored, curls)).toEqual(numbersOf(workout, curls))
      })

      it('keeps the number in the create of a set while the server still holds the removed set', async () => {
        const workout = await syncedDayB()
        const [, second] = workout.sets
        const added = await addWorkoutSet(workout, groupOf(workout, curls))

        await removeWorkoutSet(workout, second)

        expect(added.setNumber).toBe(3)
        expect((await payloadsOf('workoutSetCreate')).map(payload => payload.setNumber)).toEqual([4])
        expect(numbersOf(await serverState(workout), curls)).toEqual(numbersOf(workout, curls))
      })

      it('ends with the numbers of the device after sets on the server and sets never sent were removed', async () => {
        const workout = await syncedDayB()
        const [, second] = workout.sets
        const first = await addWorkoutSet(workout, groupOf(workout, curls))
        await removeWorkoutSet(workout, second)
        const last = await addWorkoutSet(workout, groupOf(workout, curls))

        await removeWorkoutSet(workout, first)

        expect(last.setNumber).toBe(3)
        expect((await payloadsOf('workoutSetCreate')).map(payload => payload.setNumber)).toEqual([3])
        expect(numbersOf(await serverState(workout), curls)).toEqual(numbersOf(workout, curls))
      })
    })

    it('sends the delete under the workout', async () => {
      const requests = recordRequests('delete', '/workouts/:id/sets/:setId')
      const workout = await getWorkout(completedUpperA.id)
      const [, second] = workout.sets
      await removeWorkoutSet(workout, second)

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: completedUpperA.id, setId: second.id }, body: null }])
      expect(await listEntries()).toEqual([])
      expect(await getWorkout(completedUpperA.id)).toEqual(workout)
    })

    it('treats 404 as done: the server never got a set that was added and removed on the device', async () => {
      const workout = await getWorkout(completedUpperA.id)
      await removeWorkoutSet(workout, await addWorkoutSet(workout, groupOf(workout, benchPress)))

      await syncWithoutPull()

      expect(await listEntries()).toEqual([])
      expect(await getWorkout(completedUpperA.id)).toEqual(workout)
    })

    it('keeps other server errors as failed', async () => {
      failWith('delete', '/workouts/:id/sets/:setId', 409, apiErrors.workoutSetConflict)
      const workout = await getWorkout(completedUpperA.id)
      await removeWorkoutSet(workout, workout.sets[0])

      await syncNow()

      expect(await listEntries()).toEqual([expect.objectContaining({ kind: 'workoutSetDelete', state: 'failed', errorStatus: 409, errorCode: 'CONFLICT' })])
      expect(await failedWorkoutIds()).toEqual(new Set([completedUpperA.id]))
    })
  })

  describe('Add an exercise', () => {
    it('appends the exercise with three sets prefilled from the history and enqueues one create with its sets', async () => {
      vi.setSystemTime(startTime)
      const workout = await getWorkout(abandonedPush.id)
      const exercise = await getExercise(curls.id)

      const workoutExercise = await addWorkoutExercise(workout, exercise)

      expect(workoutExercise).toEqual({
        id: expect.stringMatching(uuidPattern),
        workoutId: abandonedPush.id,
        exerciseId: curls.id,
        warmupRestSeconds: 90,
        warmupCompletedAt: null,
        updatedAt: startTime
      })
      expect(workout.exercises.at(-1)).toBe(workoutExercise)
      const sets = workout.sets.slice(2)
      expect(sets[0]).toEqual({
        id: expect.stringMatching(uuidPattern),
        workoutId: abandonedPush.id,
        planExerciseId: null,
        exerciseId: curls.id,
        setNumber: 1,
        sortOrder: 2,
        weight: 12.5,
        reps: 10,
        targetWeight: null,
        targetMinReps: 8,
        targetMaxReps: 12,
        restSeconds: 90,
        completedAt: null,
        unilateral: false,
        rightWeight: null,
        rightReps: null,
        leftCompletedAt: null,
        rightCompletedAt: null,
        updatedAt: startTime,
        exercise
      })
      // Set 1 from the last completed workout with the exercise, the others from the targets
      expect(sets.map(({ setNumber, sortOrder, weight, reps }) => [setNumber, sortOrder, weight, reps])).toEqual([[1, 2, 12.5, 10], [2, 3, null, 12], [3, 4, null, 12]])
      expect(exercisesById(await getWorkout(abandonedPush.id))).toEqual(exercisesById(workout))
      expect(await outboxEntries()).toEqual([{
        kind: 'workoutExerciseCreate',
        entityId: workoutExercise.id,
        parentId: abandonedPush.id,
        payload: { ...pick(workoutExercise, workoutExerciseCreateFields), sets: sets.map(set => pick(set, setCreateFields)) },
        state: 'pending'
      }])
    })

    it('sends the exercise with its sets under the workout and stores the answered workout', async () => {
      const requests = recordRequests('post', '/workouts/:id/exercises')
      const workout = await getWorkout(abandonedPush.id)
      const workoutExercise = await addWorkoutExercise(workout, await getExercise(curls.id))

      await syncWithoutPull()

      expect(requests).toEqual([{
        params: { id: abandonedPush.id },
        body: { ...pick(workoutExercise, workoutExerciseCreateFields), sets: workout.sets.slice(2).map(set => pick(set, setCreateFields)) }
      }])
      expect(exercisesById(await getWorkout(abandonedPush.id))).toEqual(exercisesById({
        ...serverRecord(workout),
        sets: [...workout.sets.slice(0, 2), ...workout.sets.slice(2).map(serverRecord)],
        exercises: [...workout.exercises.slice(0, 2), serverRecord(workoutExercise)]
      }))
      expect(await listEntries()).toEqual([])
    })

    it('holds the create of the exercise and the writes of its sets behind the create of the workout', async () => {
      server.use(http.post(apiUrl('/workouts'), () => new HttpResponse(null, { status: 503 }), { once: true }))
      const requests = recordRequests('post', '/workouts/:id/exercises')
      const workout = await startOwnPlan('A')
      await addWorkoutExercise(workout, await getExercise(curls.id))

      await syncNow()

      expect(requests).toEqual([])
      expect((await outboxEntries()).map(entry => entry.kind)).toEqual(['workoutCreate', 'workoutExerciseCreate'])

      await syncWithoutPull()

      expect(requests).toHaveLength(1)
      expect(await listEntries()).toEqual([])
    })
  })

  describe('Remove an exercise', () => {
    it('removes the workout exercise with its sets and enqueues the delete with the exercise name', async () => {
      const workout = await startOwnPlan('B')
      await syncWithoutPull()
      const [curlsExercise, benchExercise] = workout.exercises
      const benchSets = workout.sets.slice(3)

      await removeWorkoutExercise(workout, curlsExercise)

      expect(workout.exercises).toEqual([benchExercise])
      expect(workout.sets).toEqual(benchSets)
      expect(await queryRows('SELECT id FROM workoutSets WHERE workoutId = ? ORDER BY sortOrder', [workout.id])).toEqual(benchSets.map(({ id }) => ({ id })))
      expect(await queryRows('SELECT id FROM workoutExercises WHERE workoutId = ?', [workout.id])).toEqual([{ id: benchExercise.id }])
      expect(await outboxEntries()).toEqual([{
        kind: 'workoutExerciseDelete', entityId: curlsExercise.id, parentId: workout.id, payload: { name: curls.name }, state: 'pending'
      }])
    })

    it('drops the open writes of the workout exercise and of its sets and keeps the others', async () => {
      const workout = await getWorkout(abandonedPush.id)
      const [benchSet, legSet] = workout.sets
      const legExercise = workout.exercises.find(workoutExercise => workoutExercise.exerciseId === legExtension.id)
      await patchWorkoutSet(benchSet, { reps: 11 })
      await patchWorkoutSet(legSet, { reps: 7 })
      await patchWorkoutExercise(legExercise, { warmupCompletedAt: startTime })
      await addWorkoutSet(workout, groupOf(workout, legExtension))

      await removeWorkoutExercise(workout, legExercise)

      expect((await outboxEntries()).map(({ kind, entityId }) => [kind, entityId])).toEqual([
        ['workoutSetPatch', benchSet.id], ['workoutExerciseDelete', legExercise.id]
      ])
    })

    it('sends the delete under the workout', async () => {
      const requests = recordRequests('delete', '/workouts/:id/exercises/:workoutExerciseId')
      const workout = await getWorkout(abandonedPush.id)
      const [workoutExercise] = workout.exercises
      await removeWorkoutExercise(workout, workoutExercise)

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: abandonedPush.id, workoutExerciseId: workoutExercise.id }, body: null }])
      expect(await listEntries()).toEqual([])
      expect(await getWorkout(abandonedPush.id)).toEqual(workout)
    })

    it('treats 404 as done: the server never got an exercise that was added and removed on the device', async () => {
      const workout = await getWorkout(abandonedPush.id)
      await removeWorkoutExercise(workout, await addWorkoutExercise(workout, await getExercise(curls.id)))

      await syncWithoutPull()

      expect(await listEntries()).toEqual([])
      expect(await getWorkout(abandonedPush.id)).toEqual(workout)
    })

    it('keeps other server errors as failed', async () => {
      failWith('delete', '/workouts/:id/exercises/:workoutExerciseId', 403, apiErrors.exerciseForbidden)
      const workout = await getWorkout(abandonedPush.id)
      await removeWorkoutExercise(workout, workout.exercises[0])

      await syncNow()

      expect(await listEntries()).toEqual([expect.objectContaining({ kind: 'workoutExerciseDelete', state: 'failed', errorStatus: 403 })])
      expect(await failedWorkoutIds()).toEqual(new Set([abandonedPush.id]))
    })
  })

  describe('Order of the exercises', () => {
    const idsOf = (workout, ...exercises) => exercises.map(exercise => workout.exercises.find(workoutExercise => workoutExercise.exerciseId === exercise.id).id)

    it('sorts the sets by the new order of the exercises and merges the orders into one entry of the workout', async () => {
      const workout = await getWorkout(abandonedPush.id)
      const [benchSet, legSet] = workout.sets
      const added = await addWorkoutSet(workout, groupOf(workout, benchPress))
      await syncWithoutPull()

      await reorderWorkoutExercises(workout, idsOf(workout, benchPress, legExtension))
      await reorderWorkoutExercises(workout, idsOf(workout, legExtension, benchPress))

      expect(workout.sets).toEqual([legSet, benchSet, added])
      expect(setOrder(workout)).toEqual([[legExtension.id, 1, 0], [benchPress.id, 1, 1], [benchPress.id, 2, 2]])
      expect((await getWorkout(abandonedPush.id)).sets.map(set => [set.id, set.sortOrder])).toEqual([[legSet.id, 0], [benchSet.id, 1], [added.id, 2]])
      expect(await outboxEntries()).toEqual([{
        kind: 'workoutOrderPatch', entityId: abandonedPush.id, parentId: null, payload: { ids: idsOf(workout, legExtension, benchPress) }, state: 'pending'
      }])
    })

    it('sends the ids of the workout exercises and stores the answered workout', async () => {
      const requests = recordRequests('put', '/workouts/:id/exercise-order')
      const workout = await getWorkout(abandonedPush.id)
      const ids = idsOf(workout, legExtension, benchPress)
      await reorderWorkoutExercises(workout, ids)

      await syncWithoutPull()

      expect(requests).toEqual([{ params: { id: abandonedPush.id }, body: { ids } }])
      expect(await getWorkout(abandonedPush.id)).toEqual({ ...serverRecord(workout), sets: workout.sets.map(serverRecord) })
      expect(await listEntries()).toEqual([])
    })

    it('does not merge an order into an earlier one behind a later create of an exercise', async () => {
      const workout = await getWorkout(abandonedPush.id)
      await reorderWorkoutExercises(workout, idsOf(workout, legExtension, benchPress))
      await addWorkoutExercise(workout, await getExercise(curls.id))
      await reorderWorkoutExercises(workout, idsOf(workout, curls, legExtension, benchPress))

      expect((await outboxEntries()).map(entry => entry.kind)).toEqual(['workoutOrderPatch', 'workoutExerciseCreate', 'workoutOrderPatch'])
    })
  })

  it('ends with the device state on the server after a workout was changed offline', async () => {
    const workout = await startOwnPlan('B')
    const [curlsExercise, benchExercise] = workout.exercises
    const legExercise = await addWorkoutExercise(workout, await getExercise(legExtension.id))
    await addWorkoutSet(workout, groupOf(workout, curls))
    await removeWorkoutSet(workout, groupOf(workout, benchPress).sets[1])
    await reorderWorkoutExercises(workout, [legExercise.id, curlsExercise.id, benchExercise.id])
    await removeWorkoutExercise(workout, benchExercise)
    await removeWorkoutSet(workout, groupOf(workout, legExtension).sets[0])

    await syncWithoutPull()
    // The answer of a write that is the only open one is the whole workout as the server holds it
    await pauseWorkout(workout)
    await syncWithoutPull()

    const order = record => record.sets.map(({ id, exerciseId, setNumber, sortOrder }) => [id, exerciseId, setNumber, sortOrder])
    const serverWorkout = await getWorkout(workout.id)
    expect(setOrder(workout)).toEqual([
      [legExtension.id, 1, 1], [legExtension.id, 2, 2], [curls.id, 1, 3], [curls.id, 2, 4], [curls.id, 3, 5], [curls.id, 4, 6]
    ])
    expect(serverWorkout.updatedAt).toBe(workoutServerUpdatedAt)
    expect(order(serverWorkout)).toEqual(order(workout))
    expect(serverWorkout.exercises.map(({ id }) => id).sort()).toEqual([curlsExercise.id, legExercise.id].sort())
  })

  describe('Pull', () => {
    it.each([
      ['a pending delete of a set', 'delete', '/workouts/:id/sets/:setId', 503, async (workout) => {
        await removeWorkoutSet(workout, workout.sets[1])
        return workout
      }],
      ['a failed order of the exercises', 'put', '/workouts/:id/exercise-order', 422, async (workout) => {
        await reorderWorkoutExercises(workout, [])
        return workout
      }]
    ])('keeps the device state of a workout with %s', async (label, method, path, status, write) => {
      failWith(method, path, status)
      server.use(http.get(apiUrl('/workouts/snapshot'), () => HttpResponse.json([{ ...completedUpperA, planName: 'Server', sets: [] }])))
      const deviceState = await write(await getWorkout(completedUpperA.id))

      await syncNow()

      expect(await getWorkout(completedUpperA.id)).toEqual(deviceState)
      expect(await outboxEntries()).toHaveLength(1)
    })
  })

  describe('Labels', () => {
    const labels = async () => Promise.all((await listEntries()).map(labelEntry))

    it('labels the changes of the structure with the exercise, sets with their number and the order with the plan name', async () => {
      const workout = await getWorkout(abandonedPush.id)
      const group = exerciseGroups(workout.sets, workout.exercises)[0]
      const workoutExercise = await addWorkoutExercise(workout, await getExercise(curls.id))
      await addWorkoutSet(workout, group)
      await removeWorkoutSet(workout, group.sets[0])
      await reorderWorkoutExercises(workout, workout.exercises.map(({ id }) => id))
      await addWorkoutExercise(workout, await getExercise(benchPress.id))
      await removeWorkoutExercise(workout, workout.exercises[1])
      await removeWorkoutExercise(workout, workoutExercise)

      expect((await labels()).map(({ title, action, icon }) => [title, action, icon])).toEqual([
        [`${benchPress.name} · Satz 1`, 'unsent.actions.workoutSetCreate', icons.action.add],
        [`${benchPress.name} · Satz 1`, 'unsent.actions.workoutSetDelete', icons.action.delete],
        [abandonedPush.planName, 'unsent.actions.workoutOrderPatch', icons.action.reorder],
        [benchPress.name, 'unsent.actions.workoutExerciseCreate', icons.action.add],
        [legExtension.name, 'unsent.actions.workoutExerciseDelete', icons.action.delete],
        [curls.name, 'unsent.actions.workoutExerciseDelete', icons.action.delete]
      ])
    })

    it('labels the removal of a set and of an exercise that is not stored as unknown exercise', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json(exerciseSnapshot.filter(exercise => exercise.id !== legExtension.id))))
      await syncNow()
      const workout = await getWorkout(abandonedPush.id)
      await removeWorkoutSet(workout, await addWorkoutSet(workout, exerciseGroups(workout.sets, workout.exercises)[1]))
      await removeWorkoutExercise(workout, workout.exercises.find(workoutExercise => workoutExercise.exerciseId === legExtension.id))

      expect((await labels()).map(label => label.title)).toEqual(['Unbekannte Übung · Satz 2', 'Unbekannte Übung'])
    })
  })
})
