import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import { scheduledNotifications } from '../mocks/capacitor/localNotifications.js'
import '../../src/session/currentUser.js'
import { getExercise } from '../../src/exercises/exerciseStore.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getPlan, patchPlanExercise } from '../../src/plans/planStore.js'
import { clearRest, restState } from '../../src/workouts/restTimer.js'
import { getWorkout } from '../../src/workouts/workoutStore.js'
import { click, mountPage, pass, payloadsOf, pressed, query, startDayB, startTime, text } from '../setup/workoutPage.js'

const [, ownPlan] = planSnapshot
const [benchPress, curls] = exerciseSnapshot

const storedWarmup = async (workout, exercise) => (await getWorkout(workout.id)).exercises.find(item => item.exerciseId === exercise.id)
const warmupOf = exercise => `[data-test="workout-exercise-${exercise.id}-warmup"]`
const warmupToggleOf = exercise => `[data-test="workout-exercise-${exercise.id}-warmup-toggle"]`
const toggleOf = set => `[data-test="workout-set-${set.id}-toggle"]`
// Read out of the dots, then mode, progress and rest as text
const progressOf = exercise => `${query(`[data-test="workout-exercise-${exercise.id}-dots"]`).getAttribute('aria-label')} · ${text(`[data-test="workout-exercise-${exercise.id}-description"]`)}`
const expand = exercise => click(`[data-test="workout-exercise-${exercise.id}"]`)

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(startTime)
  await syncNow()
})

afterEach(async () => {
  await clearRest()
  await stopSync()
  vi.useRealTimers()
})

// Values, checks, rest and warm-up in the set rows of the expanded exercise of the overview
describe('WorkoutPage overview: sets of the expanded exercise', () => {
  describe('Values', () => {
    it('confirms unchanged reps as entered without saving', async () => {
      const workout = await startDayB()
      const [firstCurl] = workout.sets
      await mountPage(workout.id, 'overview')
      expect(query(`[data-test="workout-set-${firstCurl.id}-reps"]`).classList).toContain('ui-value-button--prefilled')

      await click(`[data-test="workout-set-${firstCurl.id}-reps"]`)
      expect(text('[data-test="workout-picker-title"]')).toBe('Wiederholungen · Satz 1')
      await click('[data-test="workout-picker-done"]')

      expect(await payloadsOf('workoutSetPatch')).toEqual([])
      expect(query(`[data-test="workout-set-${firstCurl.id}-reps"]`).classList).not.toContain('ui-value-button--prefilled')
      expect(query(`[data-test="workout-set-${firstCurl.id}-weight"]`).classList).toContain('ui-value-button--prefilled')
    })
  })

  describe('Sets and rest', () => {
    it('completes a set and expands the rest of the set, which pauses, adjusts, collapses and skips', async () => {
      const workout = await startDayB()
      const [firstCurl, secondCurl] = workout.sets
      await mountPage(workout.id, 'overview')

      await click(toggleOf(firstCurl))

      expect(await payloadsOf('workoutSetPatch')).toEqual([{ completedAt: startTime.toISOString() }])
      expect(pressed(toggleOf(firstCurl))).toBe('true')
      expect(progressOf(curls)).toBe('1/3 Sätze · Beidseitig · 1/3 Sätze Pause 1:30')
      expect(text('[data-test="ui-app-page-floating"] [data-test="ui-timer-bar-value"]')).toBe('01:30')
      expect(text('[data-test="ui-timer-bar-total"]')).toBe('von 1:30')
      expect(text('[data-test="ui-timer-bar-next"]')).toBe(`Pause · danach Satz ${secondCurl.setNumber} · ${curls.name}`)
      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('0:00')
      expect(restState.value).toMatchObject({ kind: 'set', setId: firstCurl.id, next: { setNumber: secondCurl.setNumber, exerciseName: curls.name } })
      expect(scheduledNotifications()[0]).toMatchObject({ title: 'Pause vorbei', body: `Zeit für Satz ${secondCurl.setNumber} · ${curls.name}` })

      await click('[data-test="ui-timer-bar-rest-toggle"]')
      await pass(30)
      expect(text('[data-test="ui-timer-bar-value"]')).toBe('01:30')
      expect(scheduledNotifications()).toEqual([])
      await click('[data-test="ui-timer-bar-rest-toggle"]')

      await click('[data-test="ui-timer-bar-plus"]')
      expect(restState.value.totalSeconds).toBe(105)
      await click('[data-test="ui-timer-bar-minus"]')
      expect(restState.value.totalSeconds).toBe(90)
      await click('[data-test="ui-timer-bar-collapse"]')
      await pass(5)

      expect(text('[data-test="ui-timer-bar-rest"]')).toBe('Pause01:25')
      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('0:35')
      expect(query('[data-test="ui-timer-bar-skip"]')).toBe(null)
      await click('[data-test="ui-timer-bar-rest"]')

      await click('[data-test="ui-timer-bar-skip"]')
      expect(restState.value).toBe(null)
      // The bar stays with the duration
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('0:35')
    })

    it('leads the rest to the next open set behind the checked one', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      await click(toggleOf(workout.sets[1]))

      expect(restState.value).toMatchObject({ setId: workout.sets[1].id, next: { setNumber: 3, exerciseName: curls.name } })
      // The guided step was another one and stays
      await click('[data-test="workout-view"]')
      expect(text('[data-test="workout-step-heading"]')).toBe('Satz 1 von 3')
    })

    it('removes the check again', async () => {
      const workout = await startDayB(1)
      const [firstCurl] = workout.sets
      await mountPage(workout.id, 'overview')

      await click(toggleOf(firstCurl))

      expect((await payloadsOf('workoutSetPatch')).at(-1)).toEqual({ completedAt: null })
      expect(pressed(toggleOf(firstCurl))).toBe('false')
      expect(restState.value).toBe(null)
    })

    it('starts no rest after the last open set of the workout', async () => {
      const workout = await startDayB(5)
      await mountPage(workout.id, 'overview')

      await click(toggleOf(workout.sets[5]))

      expect(restState.value).toBe(null)
      expect(text('[data-test="workout-feedback-title"]')).toBe(`Wie war Deine Ausführung bei ${benchPress.name}?`)
      await click('[data-test="workout-feedback-skip"]')
      expect(query(`[data-test="workout-exercise-${benchPress.id}-current"]`)).toBe(null)
    })

    it('ends a rest that still runs when the last open set is completed', async () => {
      const workout = await startDayB(4)
      await mountPage(workout.id, 'overview')
      await click(toggleOf(workout.sets[4]))
      expect(restState.value).toMatchObject({ kind: 'set', next: { setNumber: 3, exerciseName: benchPress.name } })

      await click(toggleOf(workout.sets[5]))

      expect(restState.value).toBe(null)
      expect(scheduledNotifications()).toEqual([])
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
    })
  })

  describe('Warm-up', () => {
    it('shows an open warm-up row with its rest above the sets, outside the progress', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      expect(text(`${warmupOf(curls)} [data-test$="-warmup-label"]`)).toBe('Aufwärmen')
      expect(text(`${warmupOf(curls)} [data-test$="-warmup-rest"]`)).toBe('Pause 1:30')
      expect(pressed(warmupToggleOf(curls))).toBe('false')
      expect(query(warmupToggleOf(curls)).getAttribute('aria-label')).toBe('Aufwärmen abhaken')
      expect(query(warmupOf(curls)).nextElementSibling).toBe(query(`[data-test="workout-set-${workout.sets[0].id}"]`))
      expect(progressOf(curls)).toBe('0/3 Sätze · Beidseitig · 0/3 Sätze Pause 1:30')
    })

    it('stores the warm-up and starts the expanded warm-up rest to the first set, removing the check ends it', async () => {
      const workout = await startDayB()
      const [curlsExercise] = workout.exercises
      await mountPage(workout.id, 'overview')

      await click(warmupToggleOf(curls))

      expect(await payloadsOf('workoutExercisePatch')).toEqual([{ warmupCompletedAt: startTime.toISOString() }])
      expect(pressed(warmupToggleOf(curls))).toBe('true')
      expect(progressOf(curls)).toBe('0/3 Sätze · Beidseitig · 0/3 Sätze Pause 1:30')
      expect(restState.value).toMatchObject({
        kind: 'warmup', workoutExerciseId: curlsExercise.id, setId: null, totalSeconds: 90, next: { setNumber: 1, exerciseName: curls.name }
      })
      expect(text('[data-test="ui-timer-bar-value"]')).toBe('01:30')
      expect(text('[data-test="ui-timer-bar-next"]')).toBe(`Aufwärm-Pause · danach Satz 1 · ${curls.name}`)
      expect(scheduledNotifications()[0]).toMatchObject({ title: 'Aufwärm-Pause vorbei', body: `Zeit für Satz 1 · ${curls.name}` })
      await click('[data-test="ui-timer-bar-collapse"]')
      expect(text('[data-test="ui-timer-bar-rest"]')).toBe('Aufwärmen01:30')

      await click(warmupToggleOf(curls))

      // The outbox merges both patches into one
      expect(await payloadsOf('workoutExercisePatch')).toEqual([{ warmupCompletedAt: null }])
      expect((await storedWarmup(workout, curls)).warmupCompletedAt).toBe(null)
      expect(pressed(warmupToggleOf(curls))).toBe('false')
      expect(restState.value).toBe(null)
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
    })

    it('hides the open warm-up row once a set of the exercise is completed without it', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      await click(toggleOf(workout.sets[0]))

      expect(query(warmupOf(curls))).toBe(null)
      expect(await payloadsOf('workoutExercisePatch')).toEqual([])
      await expand(benchPress)
      expect(query(warmupOf(benchPress))).not.toBe(null)
    })

    it('keeps a completed warm-up visible after a set, removing it then keeps the rest of the set', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')
      await click(warmupToggleOf(curls))

      await click(toggleOf(workout.sets[0]))

      expect(pressed(warmupToggleOf(curls))).toBe('true')
      expect(restState.value).toMatchObject({ kind: 'set', workoutExerciseId: null })

      await click(warmupToggleOf(curls))

      expect(query(warmupOf(curls))).toBe(null)
      expect(restState.value).toMatchObject({ kind: 'set', setId: workout.sets[0].id })
      expect((await storedWarmup(workout, curls)).warmupCompletedAt).toBe(null)
    })

    it('stores a warm-up with a rest of 0 seconds without starting a timer and keeps a running rest expanded', async () => {
      const plan = await getPlan(ownPlan.id)
      await patchPlanExercise(plan.exercises.find(planExercise => planExercise.exerciseId === curls.id), { warmupRestSeconds: 0 })
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')
      expect(text(`${warmupOf(curls)} [data-test$="-warmup-rest"]`)).toBe('Pause 0:00')
      await expand(benchPress)
      await click(toggleOf(workout.sets[3]))
      expect(query('[data-test="ui-timer-bar-skip"]')).not.toBe(null)
      await expand(curls)

      await click(warmupToggleOf(curls))

      expect(await payloadsOf('workoutExercisePatch')).toEqual([{ warmupCompletedAt: startTime.toISOString() }])
      expect(pressed(warmupToggleOf(curls))).toBe('true')
      expect(restState.value).toMatchObject({ kind: 'set', setId: workout.sets[3].id })
      expect(query('[data-test="ui-timer-bar-skip"]')).not.toBe(null)
    })
  })

  describe('Feedback', () => {
    it('asks for the feedback after the last set of an exercise and stores the choice', async () => {
      const workout = await startDayB(2)
      await mountPage(workout.id, 'overview')

      await click(toggleOf(workout.sets[2]))

      expect(query('[data-test="ui-timer-bar-rest"]')).not.toBe(null)
      expect(query('[data-test="ui-timer-bar-collapse"]')).toBe(null)
      await click('[data-test="workout-feedback-NEGATIVE"]')

      expect((await getExercise(curls.id)).executionFeedback).toBe('NEGATIVE')
      expect(query('[data-test="workout-feedback"]')).toBe(null)
      expect(text(`[data-test="workout-exercise-${benchPress.id}-current"]`)).toBe('Jetzt')
    })
  })
})
