import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { setPlatform } from '../mocks/capacitor/core.js'
import { activityCalls, rejectActivityCalls } from '../mocks/capacitor/workoutActivity.js'
import { setLocale } from '../../src/i18n/index.js'
import { adjustRest, clearRest, pauseRest, resumeRest, startRest } from '../../src/workouts/restTimer.js'
import { restoreActivityWorkout, setActivityWorkout } from '../../src/workouts/workoutActivity.js'

const now = new Date('2026-12-11T10:00:00.000Z')
const at = seconds => new Date(now.getTime() + seconds * 1000).toISOString()
const pass = seconds => vi.advanceTimersByTimeAsync(seconds * 1000)

const benchPress = { id: 'exercise-1', name: 'Bankdrücken' }

// Started 30 minutes ago with one minute of pauses, so it runs for 29 minutes
function runningWorkout () {
  return reactive({
    id: 'workout-1',
    status: 'IN_PROGRESS',
    startedAt: at(-30 * 60),
    completedAt: null,
    pausedAt: null,
    totalPausedMs: 60000,
    sets: [
      { id: 'set-1', exerciseId: 'bench', setNumber: 1, exercise: benchPress, completedAt: null },
      { id: 'set-2', exerciseId: 'bench', setNumber: 2, exercise: benchPress, completedAt: null },
      { id: 'set-3', exerciseId: 'unknown', setNumber: 1, exercise: null, completedAt: null }
    ]
  })
}

const runningPayload = {
  startedAt: at(-29 * 60),
  pausedSeconds: null,
  setsDone: 0,
  setsTotal: 3,
  setsText: '0/3 Sätze',
  title: 'Training läuft',
  elapsedTitle: 'Training',
  nextTitle: 'Nächster Satz',
  nextText: 'Satz 1 · Bankdrücken',
  rest: null
}

const setRest = {
  workoutId: 'workout-1', kind: 'set', setId: 'set-1', next: { setNumber: 2, exerciseName: 'Bankdrücken' }, seconds: 90, title: 'Pause vorbei', body: 'Zeit für Satz 2 · Bankdrücken'
}

const restLabels = { label: 'Pause', doneLabel: 'Pause vorbei', doneNextTitle: 'Jetzt dran' }

async function show (workout) {
  setActivityWorkout(workout)
  await flushPromises()
}

function complete (set) {
  set.completedAt = new Date().toISOString()
  return flushPromises()
}

const lastCall = () => activityCalls().at(-1)

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(now)
})

// Runs before the fake forgets its calls, so the end of this cleanup never reaches the next test
afterEach(async () => {
  await clearRest()
  await show(null)
  vi.useRealTimers()
})

describe('Workout activity', () => {
  describe('App start', () => {
    // Must stay the first test: its cleanup hands over null as well
    it('sends nothing before a workout is handed over, then ends an activity an earlier app run left behind', async () => {
      await flushPromises()

      expect(activityCalls()).toEqual([])

      restoreActivityWorkout(null)
      await flushPromises()

      expect(activityCalls()).toEqual([{ method: 'end' }])
    })

    it('keeps the workout its page handed over when the app start reads the stored one later', async () => {
      const workout = runningWorkout()
      await show(workout)

      restoreActivityWorkout({ ...runningWorkout(), sets: [] })
      await flushPromises()
      await complete(workout.sets[0])

      expect(activityCalls().map(({ payload }) => payload.setsText)).toEqual(['0/3 Sätze', '1/3 Sätze'])
    })
  })

  describe('Workout', () => {
    it('shows the running workout with its start moved by the pauses and the first open set', async () => {
      await show(runningWorkout())

      expect(activityCalls()).toEqual([{ method: 'show', payload: runningPayload }])
    })

    it('sends nothing while time passes or values outside the activity change', async () => {
      const workout = runningWorkout()
      await show(workout)

      await pass(30)
      workout.sets[0].weight = 80
      await flushPromises()

      expect(activityCalls()).toHaveLength(1)
    })

    it('updates the progress and the next set when a set is completed', async () => {
      const workout = runningWorkout()
      await show(workout)

      await complete(workout.sets[0])

      expect(lastCall().payload).toEqual({ ...runningPayload, setsDone: 1, setsText: '1/3 Sätze', nextText: 'Satz 2 · Bankdrücken' })

      await complete(workout.sets[1])

      expect(lastCall().payload).toMatchObject({ setsDone: 2, nextText: 'Satz 1 · Unbekannte Übung' })

      await complete(workout.sets[2])

      expect(lastCall().payload).toMatchObject({ setsDone: 3, setsTotal: 3, nextText: '' })
      expect(activityCalls()).toHaveLength(4)
    })

    it('shows the elapsed time of a paused workout and counts on after the resume', async () => {
      const workout = runningWorkout()
      await show(workout)
      await pass(10)

      workout.status = 'PAUSED'
      workout.pausedAt = at(10)
      await pass(20)

      expect(lastCall().payload).toEqual({ ...runningPayload, startedAt: null, pausedSeconds: 29 * 60 + 10, title: 'Training pausiert' })
      expect(activityCalls()).toHaveLength(2)

      workout.status = 'IN_PROGRESS'
      workout.pausedAt = null
      workout.totalPausedMs += 20000
      await flushPromises()

      expect(lastCall().payload).toEqual({ ...runningPayload, startedAt: at(-29 * 60 + 20) })
      expect(activityCalls()).toHaveLength(3)
    })

    it('uses the language of the app', async () => {
      await show(runningWorkout())

      setLocale('en')
      await flushPromises()

      expect(lastCall().payload).toMatchObject({
        title: 'Workout running', elapsedTitle: 'Workout', setsText: '0/3 sets', nextTitle: 'Next set', nextText: 'Set 1 · Bankdrücken'
      })
    })
  })

  describe('Rest', () => {
    it('shows the rest with the set it leads to and removes it when the rest ends', async () => {
      const workout = runningWorkout()
      await show(workout)
      await complete(workout.sets[0])

      await startRest(setRest)
      await flushPromises()

      expect(lastCall().payload).toEqual({
        ...runningPayload,
        setsDone: 1,
        setsText: '1/3 Sätze',
        nextText: 'Satz 2 · Bankdrücken',
        rest: { ...restLabels, startsAt: at(0), endsAt: at(90), pausedSeconds: null }
      })
      expect(activityCalls()).toHaveLength(3)

      await pass(89)

      expect(activityCalls()).toHaveLength(3)

      await pass(1)
      await flushPromises()

      expect(lastCall().payload.rest).toBe(null)
      expect(activityCalls()).toHaveLength(4)
    })

    it('follows the rest when it is adjusted, paused and continued', async () => {
      await show(runningWorkout())
      await startRest(setRest)
      await pass(10)

      await adjustRest(15)
      await flushPromises()

      expect(lastCall().payload.rest).toEqual({ ...restLabels, startsAt: at(0), endsAt: at(105), pausedSeconds: null })

      await pauseRest()
      await pass(30)

      expect(lastCall().payload.rest).toEqual({ ...restLabels, startsAt: null, endsAt: null, pausedSeconds: 95 })

      await resumeRest()
      await flushPromises()

      expect(lastCall().payload.rest).toEqual({ ...restLabels, startsAt: at(30), endsAt: at(135), pausedSeconds: null })
      expect(activityCalls()).toHaveLength(5)
    })

    it('names the rest after the warm-up and the first set of the exercise', async () => {
      await show(runningWorkout())

      await startRest({
        workoutId: 'workout-1', kind: 'warmup', workoutExerciseId: 'workout-exercise-1', next: { setNumber: 1, exerciseName: 'Bankdrücken' }, seconds: 120, title: 'Aufwärm-Pause vorbei', body: 'Zeit für Satz 1 · Bankdrücken'
      })
      await flushPromises()

      expect(lastCall().payload).toMatchObject({ nextText: 'Satz 1 · Bankdrücken', rest: { label: 'Aufwärm-Pause', startsAt: at(0), endsAt: at(120) } })
    })

    it('falls back to the first open set when the rest names no next set', async () => {
      await show(runningWorkout())

      await startRest({ ...setRest, next: null })
      await flushPromises()

      expect(lastCall().payload).toMatchObject({ nextText: 'Satz 1 · Bankdrücken', rest: restLabels })
    })

    it('ignores the rest of another workout', async () => {
      await show(runningWorkout())

      await startRest({ ...setRest, workoutId: 'workout-2' })
      await flushPromises()

      expect(activityCalls()).toEqual([{ method: 'show', payload: runningPayload }])
    })
  })

  describe('End', () => {
    it('ends the activity once when the workout is finished and no workout is handed over afterwards', async () => {
      const workout = runningWorkout()
      await show(workout)

      workout.status = 'COMPLETED'
      workout.completedAt = at(0)
      await flushPromises()

      expect(activityCalls().map(({ method }) => method)).toEqual(['show', 'end'])

      await show(null)

      expect(activityCalls()).toHaveLength(2)
    })

    it('ends the activity when a running workout is replaced by none', async () => {
      await show(runningWorkout())

      await show(null)

      expect(activityCalls().map(({ method }) => method)).toEqual(['show', 'end'])
    })

    it('shows no activity for a finished workout', async () => {
      await show({ ...runningWorkout(), status: 'ABANDONED', completedAt: at(0) })

      expect(activityCalls()).toEqual([])
    })
  })

  describe('Platform', () => {
    it('calls nothing on Android', async () => {
      setPlatform('android')
      const workout = runningWorkout()

      await show(workout)
      await startRest(setRest)
      await show(null)

      expect(activityCalls()).toEqual([])
    })

    it('keeps working when the user switched Live Activities off', async () => {
      rejectActivityCalls()
      const workout = runningWorkout()

      await show(workout)
      await complete(workout.sets[0])

      expect(activityCalls().map(({ method }) => method)).toEqual(['show', 'show'])
    })
  })
})
