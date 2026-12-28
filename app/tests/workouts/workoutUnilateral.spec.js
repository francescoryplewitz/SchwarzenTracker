import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import { workoutServerUpdatedAt } from '../setup/handlers/workouts.js'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import '../../src/session/currentUser.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getPlan, patchPlanExercise } from '../../src/plans/planStore.js'
import { exerciseGroups } from '../../src/workouts/workoutMetrics.js'
import {
  addWorkoutSet, completedSetsBetween, completedSetsOfExercises, finishWorkout, getWorkout, patchWorkoutSet, setExerciseUnilateral, startWorkout, toggleSetSide
} from '../../src/workouts/workoutStore.js'

// Unilateral sets in the workout store: start, checks per side and the switch of the mode during the workout
const ownPlan = planSnapshot[1]
const curls = exerciseSnapshot[1]
const startTime = '2026-12-11T09:00:00.000Z'
const minutesAfterStart = minutes => new Date(new Date(startTime).getTime() + minutes * 60000).toISOString()

// The pull would replace the stored answer of a sender with the snapshot, so these runs end after the flush
async function syncWithoutPull () {
  server.use(http.get(apiUrl('/workouts/snapshot'), () => new HttpResponse(null, { status: 503 })))
  await expect(syncNow()).rejects.toThrow()
}

const setPatches = async () => (await listEntries()).filter(entry => entry.kind === 'workoutSetPatch').map(({ entityId, parentId, payload }) => ({ entityId, parentId, payload }))
const curlsGroup = workout => exerciseGroups(workout.sets, workout.exercises).find(group => group.exerciseId === curls.id)
const values = ({ unilateral, weight, reps, rightWeight, rightReps }) => [unilateral, weight, reps, rightWeight, rightReps]
const storedSets = async workout => (await getWorkout(workout.id)).sets

// Day B of the own plan starts with three sets of curls; the history has one bilateral set 1 (12.5 kg × 10), the target is 12 reps
async function startDayB (unilateral) {
  const plan = await getPlan(ownPlan.id)
  await patchPlanExercise(plan.exercises.find(planExercise => planExercise.exerciseId === curls.id), { unilateral })
  return startWorkout(plan, 'B')
}

// Completed workout with one unilateral set 1 of the curls: left 16 kg × 8, right 14 kg × 6
async function trainUnilateral () {
  const workout = await startDayB(true)
  await patchWorkoutSet(workout.sets[0], { weight: 16, reps: 8, rightWeight: 14, rightReps: 6 })
  await toggleSetSide(workout.sets[0], 'left')
  await toggleSetSide(workout.sets[0], 'right')
  vi.setSystemTime(minutesAfterStart(30))
  await finishWorkout(workout, 'COMPLETED')
  vi.setSystemTime(minutesAfterStart(60))
  return workout
}

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'] })
  await syncNow()
  vi.setSystemTime(startTime)
})

afterEach(async () => {
  await stopSync()
  vi.useRealTimers()
})

describe('Unilateral sets', () => {
  describe('Start and reading', () => {
    it('starts, sends and stores the sets of a unilateral plan exercise with both sides', async () => {
      const workout = await startDayB(true)

      expect(workout.sets.map(values).slice(0, 4)).toEqual([[true, null, 12, null, 12], [true, null, 12, null, 12], [true, null, 12, null, 12], [false, 80, 8, null, null]])
      expect(await storedSets(workout)).toEqual(workout.sets)
      const { payload } = (await listEntries()).find(entry => entry.kind === 'workoutCreate')
      expect(payload.sets[0]).toMatchObject({ unilateral: true, rightWeight: null, rightReps: 12, leftCompletedAt: null, rightCompletedAt: null })

      await syncWithoutPull()

      expect(await storedSets(workout)).toEqual(workout.sets.map(set => ({ ...set, updatedAt: workoutServerUpdatedAt })))
    })

    it('reads the history with true or false and prefills the next workout of the same mode', async () => {
      const trained = await trainUnilateral()
      const inHistory = sets => sets.filter(set => set.exerciseId === curls.id).map(values)

      expect(inHistory(await completedSetsOfExercises([curls.id], new Date().toISOString()))).toEqual([[true, 16, 8, 14, 6], [false, 12.5, 10, null, null]])
      expect(inHistory(await completedSetsBetween(trained.startedAt, '2027-01-01T00:00:00.000Z'))).toEqual([[true, 16, 8, 14, 6]])
      expect(values((await startDayB(true)).sets[0])).toEqual([true, 16, 8, 14, 6])
      expect(values((await startDayB(false)).sets[0])).toEqual([false, 12.5, 10, null, null])
    })

    it('adds a set with both sides', async () => {
      const workout = await startDayB(true)
      await patchWorkoutSet(workout.sets[2], { weight: 16, rightWeight: 14 })

      const set = await addWorkoutSet(workout, curlsGroup(workout))

      expect(values(set)).toEqual([true, 16, 12, 14, 12])
      expect((await listEntries()).at(-1).payload).toMatchObject({ unilateral: true, rightWeight: 14, rightReps: 12 })
    })
  })

  describe('Checks per side', () => {
    it.each([['left', 'right'], ['right', 'left']])('completes the set with the second side, %s first', async (first, second) => {
      const workout = await startDayB(true)
      await syncWithoutPull()
      const [set] = workout.sets

      await toggleSetSide(set, first)

      expect((await setPatches())[0].payload).toEqual({ [`${first}CompletedAt`]: startTime })
      expect(set.completedAt).toBe(null)

      vi.setSystemTime(minutesAfterStart(1))
      await toggleSetSide(set, second)

      expect(set).toMatchObject({ [`${first}CompletedAt`]: startTime, [`${second}CompletedAt`]: minutesAfterStart(1), completedAt: minutesAfterStart(1) })
      expect((await storedSets(workout))[0]).toEqual(set)
    })

    it('merges values, checks and their removal into one entry without losing a field', async () => {
      const workout = await startDayB(true)
      const [set] = workout.sets

      await patchWorkoutSet(set, { weight: 16, rightWeight: 16 })
      await toggleSetSide(set, 'left')
      await patchWorkoutSet(set, { rightReps: 6 })
      await toggleSetSide(set, 'right')

      const payload = { weight: 16, rightWeight: 16, leftCompletedAt: startTime, rightReps: 6, rightCompletedAt: startTime, completedAt: startTime }
      expect(await setPatches()).toEqual([{ entityId: set.id, parentId: workout.id, payload }])

      await toggleSetSide(set, 'left')

      expect(set).toMatchObject({ leftCompletedAt: null, rightCompletedAt: startTime, completedAt: null })
      expect((await setPatches())[0].payload).toEqual({ ...payload, leftCompletedAt: null, completedAt: null })

      await syncWithoutPull()

      expect((await storedSets(workout))[0]).toEqual({ ...set, updatedAt: workoutServerUpdatedAt })
    })

    it('sends only the side when the check of a half done set is removed', async () => {
      const workout = await startDayB(true)
      await toggleSetSide(workout.sets[0], 'left')
      await syncWithoutPull()

      await toggleSetSide(workout.sets[0], 'left')

      expect((await setPatches())[0].payload).toEqual({ leftCompletedAt: null })
    })
  })

  describe('Switch of the mode', () => {
    it('keeps the current values for both sides without a history of the mode', async () => {
      const workout = await startDayB(false)
      const others = workout.sets.slice(3).map(values)

      await setExerciseUnilateral(curlsGroup(workout), true)

      expect(workout.sets.map(values)).toEqual([[true, 12.5, 10, 12.5, 10], [true, null, 12, null, 12], [true, null, 12, null, 12], ...others])
      expect(await storedSets(workout)).toEqual(workout.sets)
      expect(await setPatches()).toEqual([
        { entityId: workout.sets[0].id, parentId: workout.id, payload: { unilateral: true, weight: 12.5, reps: 10, rightWeight: 12.5, rightReps: 10 } },
        { entityId: workout.sets[1].id, parentId: workout.id, payload: { unilateral: true, weight: null, reps: 12, rightWeight: null, rightReps: 12 } },
        { entityId: workout.sets[2].id, parentId: workout.id, payload: { unilateral: true, weight: null, reps: 12, rightWeight: null, rightReps: 12 } }
      ])
    })

    it('takes the values of the last training of the mode, for a missing set number those of its last set, and clears the right side of bilateral sets', async () => {
      await trainUnilateral()
      const workout = await startDayB(false)

      await setExerciseUnilateral(curlsGroup(workout), true)

      expect(workout.sets.slice(0, 2).map(values)).toEqual([[true, 16, 8, 14, 6], [true, 16, 8, 14, 6]])

      await setExerciseUnilateral(curlsGroup(workout), false)

      expect(workout.sets.slice(0, 2).map(values)).toEqual([[false, 12.5, 10, null, null], [false, 12.5, 10, null, null]])
      expect(await storedSets(workout)).toEqual(workout.sets)
    })

    it('leaves completed and half done sets and sets of the mode as they are', async () => {
      const workout = await startDayB(true)
      const [done, halfDone, open] = workout.sets
      await toggleSetSide(done, 'left')
      await toggleSetSide(done, 'right')
      await toggleSetSide(halfDone, 'left')
      await syncWithoutPull()

      const switched = await setExerciseUnilateral(curlsGroup(workout), false)

      expect(switched).toEqual([open])
      expect([done, halfDone, open].map(set => set.unilateral)).toEqual([true, true, false])
      expect((await setPatches()).map(patch => patch.entityId)).toEqual([open.id])

      await patchWorkoutSet(open, { weight: 20 })
      const added = await addWorkoutSet(workout, curlsGroup(workout))
      await patchWorkoutSet(added, { unilateral: true, rightWeight: 18, rightReps: 5 })
      await setExerciseUnilateral(curlsGroup(workout), true)

      expect(values(open)).toEqual([true, 20, 10, 20, 10])
      expect(values(added)).toEqual([true, 20, 10, 18, 5])
    })
  })
})
