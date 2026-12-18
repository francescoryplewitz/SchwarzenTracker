import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import workoutSnapshot from '../fixtures/workoutSnapshot.json'
import { scheduledNotifications } from '../mocks/capacitor/localNotifications.js'
import { activityCalls } from '../mocks/capacitor/workoutActivity.js'
import AppRoot from '../../src/appRoot.vue'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { getExercise } from '../../src/exercises/exerciseStore.js'
import { runStatement } from '../../src/offline/database.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getPlan, patchPlanExercise } from '../../src/plans/planStore.js'
import { clearRest, restState } from '../../src/workouts/restTimer.js'
import { getWorkout, patchWorkoutSet, startWorkout } from '../../src/workouts/workoutStore.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

const [, ownPlan] = planSnapshot
const [benchPress, curls] = exerciseSnapshot
const [, completedUpperA] = workoutSnapshot
const startTime = new Date('2026-12-11T09:00:00.000Z')

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const pass = seconds => vi.advanceTimersByTimeAsync(seconds * 1000)

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const mountPage = async (id) => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/training')
  await router.isReady()
  await router.push(`/training/workouts/${id}`)
  mountWithQuasar(AppRoot, { router, attachTo: document.body })
  await flushPromises()
  return router
}

// Day B of the own plan: three curl sets, then three bench press sets; doneSets of them are completed beforehand
async function startDayB (doneSets = 0) {
  const workout = await startWorkout(await getPlan(ownPlan.id), 'B')
  for (const set of workout.sets.slice(0, doneSets)) {
    await patchWorkoutSet(set, { completedAt: startTime.toISOString() })
  }
  return workout
}

const warmupPayloads = async () => (await listEntries()).filter(entry => entry.kind === 'workoutExercisePatch').map(entry => entry.payload)
const storedWarmup = async (workout, exercise) => (await getWorkout(workout.id)).exercises.find(item => item.exerciseId === exercise.id)
const pressed = selector => query(selector).getAttribute('aria-pressed')
const warmupOf = exercise => `[data-test="workout-exercise-${exercise.id}-warmup"]`
const warmupToggleOf = exercise => `[data-test="workout-exercise-${exercise.id}-warmup-toggle"]`
const setPayloads = async () => (await listEntries()).filter(entry => entry.kind === 'workoutSetPatch').map(entry => entry.payload)
const workoutPayloads = async () => (await listEntries()).filter(entry => entry.kind === 'workoutPatch').map(entry => entry.payload)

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

describe('WorkoutPage', () => {
  describe('Running workout', () => {
    it('shows plan, day, status, ticking duration and the exercises with their sets', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      expect(text('[data-test="ui-app-page-header-title"]')).toBe(ownPlan.name)
      expect(text('[data-test="ui-app-page-header-badges"] [data-test="workout-day"]')).toBe('Tag B')
      expect(text('[data-test="ui-app-page-header-badges"] [data-test="workout-status"]')).toBe('Läuft')
      expect(text('[data-test="ui-app-page-floating"] [data-test="ui-timer-bar-duration"]')).toBe('0:00')
      expect(query('[data-test="ui-timer-bar-toggle"]').getAttribute('aria-label')).toBe('Workout pausieren')
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
      expect(text('[data-test="workout-set-legend-prefilled"]')).toBe('80kgvorbelegt')
      expect(query('[data-test="workout-set-legend-prefilled-sample"]').classList).toContain('ui-value-button--prefilled')
      expect(text('[data-test="workout-set-legend-entered"]')).toBe('80kgeingetragen')
      expect(query('[data-test="workout-set-legend-entered-sample"]').classList).not.toContain('ui-value-button--prefilled')
      expect(query('[data-test="ui-nav-pill-training"]')).toBe(null)

      await pass(65)

      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('1:05')
      expect(text(`[data-test="workout-exercise-${curls.id}-title"]`)).toBe(curls.name)
      expect(text(`[data-test="workout-exercise-${curls.id}-meta"]`)).toBe('3 Sätze · Pause 1:30')
      expect(text(`[data-test="workout-exercise-${curls.id}-progress"]`)).toBe('0/3')
      const [firstCurl] = workout.sets
      expect(text(`[data-test="workout-set-${firstCurl.id}-target"]`)).toBe('Ziel10–12')
      expect(query(`[data-test="workout-set-${firstCurl.id}-weight"]`).classList).toContain('ui-value-button--prefilled')
    })

    it('shows the newest note of an exercise and an add row without notes', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      expect(text(`[data-test="workout-exercise-${benchPress.id}-note-label"]`)).toBe(benchPress.notes[0].note)
      expect(text(`[data-test="workout-exercise-${benchPress.id}-note-description"]`)).toBe('vor 5 Tagen')
      expect(text(`[data-test="workout-exercise-${curls.id}-add-note"]`)).toBe('Notiz hinzufügen')

      await click(`[data-test="workout-exercise-${curls.id}-add-note"]`)

      expect(text('[data-test="exercise-notes-title"]')).toBe(`Notizen · ${curls.name}`)
    })

    it('saves a weight on "Fertig" and shows it as entered', async () => {
      const workout = await startDayB()
      const [firstCurl] = workout.sets
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${firstCurl.id}-weight"]`)
      expect(text('[data-test="workout-picker-title"]')).toBe('Gewicht · Satz 1')
      await click('[data-test="workout-picker-display"]')
      const input = query('[data-test="workout-picker-input"]')
      input.value = '22,5'
      input.dispatchEvent(new Event('input'))
      input.dispatchEvent(new Event('blur'))
      await flushPromises()
      expect(await setPayloads()).toEqual([])
      await click('[data-test="workout-picker-done"]')

      expect(await setPayloads()).toEqual([{ weight: 22.5 }])
      expect(text(`[data-test="workout-set-${firstCurl.id}-weight"]`)).toBe('22,5kg')
      expect(query(`[data-test="workout-set-${firstCurl.id}-weight"]`).classList).not.toContain('ui-value-button--prefilled')
      expect(query(`[data-test="workout-set-${firstCurl.id}-reps"]`).classList).toContain('ui-value-button--prefilled')
    })

    it('confirms unchanged reps as entered without saving', async () => {
      const workout = await startDayB()
      const [firstCurl] = workout.sets
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${firstCurl.id}-reps"]`)
      await click('[data-test="workout-picker-done"]')

      expect(await setPayloads()).toEqual([])
      expect(query(`[data-test="workout-set-${firstCurl.id}-reps"]`).classList).not.toContain('ui-value-button--prefilled')
    })

    it('goes back to the training page while the workout keeps running', async () => {
      const workout = await startDayB()
      const router = await mountPage(workout.id)

      await click('[data-test="workout-back"]')

      expect(router.currentRoute.value.path).toBe('/training')
      expect((await getWorkout(workout.id)).status).toBe('IN_PROGRESS')
    })
  })

  describe('Sets and rest', () => {
    it('completes a set and expands the rest of the set, which pauses, adjusts, collapses and skips', async () => {
      const workout = await startDayB()
      const [firstCurl, secondCurl] = workout.sets
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${firstCurl.id}-toggle"]`)

      expect(await setPayloads()).toEqual([{ completedAt: startTime.toISOString() }])
      expect(query(`[data-test="workout-set-${firstCurl.id}-toggle"]`).getAttribute('aria-pressed')).toBe('true')
      expect(text(`[data-test="workout-exercise-${curls.id}-progress"]`)).toBe('1/3')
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

    it('removes the check again', async () => {
      const workout = await startDayB(1)
      const [firstCurl] = workout.sets
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${firstCurl.id}-toggle"]`)

      expect((await setPayloads()).at(-1)).toEqual({ completedAt: null })
      expect(query(`[data-test="workout-set-${firstCurl.id}-toggle"]`).getAttribute('aria-pressed')).toBe('false')
      expect(restState.value).toBe(null)
    })

    it('starts no rest after the last open set of the workout', async () => {
      const workout = await startDayB(5)
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${workout.sets[5].id}-toggle"]`)

      expect(restState.value).toBe(null)
      expect(text('[data-test="workout-feedback-title"]')).toBe(`Wie war Deine Ausführung bei ${benchPress.name}?`)
    })

    it('ends a rest that still runs when the last open set is completed', async () => {
      const workout = await startDayB(4)
      await mountPage(workout.id)
      await click(`[data-test="workout-set-${workout.sets[4].id}-toggle"]`)
      expect(restState.value).toMatchObject({ kind: 'set', next: { setNumber: 3, exerciseName: benchPress.name } })

      await click(`[data-test="workout-set-${workout.sets[5].id}-toggle"]`)

      expect(restState.value).toBe(null)
      expect(scheduledNotifications()).toEqual([])
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
    })
  })

  describe('Warm-up', () => {
    it('shows an open warm-up row with its rest above the sets of every exercise, outside the progress', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      expect(text(`${warmupOf(curls)} [data-test$="-warmup-label"]`)).toBe('Aufwärmen')
      expect(text(`${warmupOf(curls)} [data-test$="-warmup-rest"]`)).toBe('Pause 1:30')
      expect(pressed(warmupToggleOf(curls))).toBe('false')
      expect(query(warmupToggleOf(curls)).getAttribute('aria-label')).toBe('Aufwärmen abhaken')
      expect(query(warmupOf(curls)).nextElementSibling).toBe(query(`[data-test="workout-set-${workout.sets[0].id}"]`))
      expect(query(warmupOf(benchPress))).not.toBe(null)
      expect(text(`[data-test="workout-exercise-${curls.id}-progress"]`)).toBe('0/3')
    })

    it('stores the warm-up and starts the expanded warm-up rest to the first set, removing the check ends it', async () => {
      const workout = await startDayB()
      const [curlsExercise] = workout.exercises
      await mountPage(workout.id)

      await click(warmupToggleOf(curls))

      expect(await warmupPayloads()).toEqual([{ warmupCompletedAt: startTime.toISOString() }])
      expect(pressed(warmupToggleOf(curls))).toBe('true')
      expect(text(`[data-test="workout-exercise-${curls.id}-progress"]`)).toBe('0/3')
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
      expect(await warmupPayloads()).toEqual([{ warmupCompletedAt: null }])
      expect((await storedWarmup(workout, curls)).warmupCompletedAt).toBe(null)
      expect(pressed(warmupToggleOf(curls))).toBe('false')
      expect(restState.value).toBe(null)
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
    })

    it('hides the open warm-up row once a set of the exercise is completed without it', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${workout.sets[0].id}-toggle"]`)

      expect(query(warmupOf(curls))).toBe(null)
      expect(query(warmupOf(benchPress))).not.toBe(null)
      expect(await warmupPayloads()).toEqual([])
    })

    it('keeps a completed warm-up visible after a set, removing it then keeps the rest of the set', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)
      await click(warmupToggleOf(curls))

      await click(`[data-test="workout-set-${workout.sets[0].id}-toggle"]`)

      expect(pressed(warmupToggleOf(curls))).toBe('true')
      expect(restState.value).toMatchObject({ kind: 'set', workoutExerciseId: null })

      await click(warmupToggleOf(curls))

      expect(query(warmupOf(curls))).toBe(null)
      expect(restState.value).toMatchObject({ kind: 'set', setId: workout.sets[0].id })
      expect((await storedWarmup(workout, curls)).warmupCompletedAt).toBe(null)
    })

    it('stores a warm-up with a rest of 0 seconds without starting a timer', async () => {
      const plan = await getPlan(ownPlan.id)
      await patchPlanExercise(plan.exercises.find(planExercise => planExercise.exerciseId === curls.id), { warmupRestSeconds: 0 })
      const workout = await startDayB()
      await mountPage(workout.id)
      expect(text(`${warmupOf(curls)} [data-test$="-warmup-rest"]`)).toBe('Pause 0:00')

      await click(warmupToggleOf(curls))

      expect(await warmupPayloads()).toEqual([{ warmupCompletedAt: startTime.toISOString() }])
      expect(pressed(warmupToggleOf(curls))).toBe('true')
      expect(restState.value).toBe(null)
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
    })

    it('keeps the expanded rest of a set when a warm-up with a rest of 0 seconds is checked', async () => {
      const plan = await getPlan(ownPlan.id)
      await patchPlanExercise(plan.exercises.find(planExercise => planExercise.exerciseId === curls.id), { warmupRestSeconds: 0 })
      const workout = await startDayB()
      await mountPage(workout.id)
      await click(`[data-test="workout-set-${workout.sets[3].id}-toggle"]`)
      expect(query('[data-test="ui-timer-bar-skip"]')).not.toBe(null)

      await click(warmupToggleOf(curls))

      expect(pressed(warmupToggleOf(curls))).toBe('true')
      expect(restState.value).toMatchObject({ kind: 'set', setId: workout.sets[3].id })
      expect(query('[data-test="ui-timer-bar-skip"]')).not.toBe(null)
    })

    it('stores the warm-up of a paused workout without starting a rest', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)
      await click('[data-test="ui-timer-bar-toggle"]')

      await click(warmupToggleOf(curls))

      expect((await storedWarmup(workout, curls)).warmupCompletedAt).toBe(startTime.toISOString())
      expect(pressed(warmupToggleOf(curls))).toBe('true')
      expect(restState.value).toBe(null)
    })

    it('shows no warm-up row in a workout started before the warm-up was stored', async () => {
      const workout = await startDayB()
      await runStatement('DELETE FROM workoutExercises WHERE workoutId = ?', [workout.id])
      await mountPage(workout.id)

      expect(query(`[data-test="workout-set-${workout.sets[0].id}"]`)).not.toBe(null)
      expect(query(warmupOf(curls))).toBe(null)
      expect(query(warmupOf(benchPress))).toBe(null)
    })
  })

  describe('Live Activity', () => {
    it('follows the running workout, keeps it when the page is left and ends it when the workout is finished', async () => {
      const workout = await startDayB(1)
      const router = await mountPage(workout.id)

      await click(`[data-test="workout-set-${workout.sets[1].id}-toggle"]`)

      expect(activityCalls().at(-1)).toMatchObject({
        method: 'show', payload: { setsText: '2/6 Sätze', elapsedTitle: 'Training', nextText: `Satz 3 · ${curls.name}`, rest: { label: 'Pause' } }
      })

      await click('[data-test="ui-timer-bar-collapse"]')
      await click('[data-test="workout-back"]')

      expect(activityCalls().map(({ method }) => method)).not.toContain('end')

      await router.push(`/training/workouts/${workout.id}`)
      await flushPromises()
      await click('[data-test="workout-abandon"]')
      await click('[data-test="workout-abandon-dialog-confirm"]')

      expect(activityCalls().at(-1)).toEqual({ method: 'end' })
    })
  })

  describe('Feedback', () => {
    it('asks for the feedback after the last set of an exercise and stores the choice', async () => {
      const workout = await startDayB(2)
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${workout.sets[2].id}-toggle"]`)

      expect(query('[data-test="ui-timer-bar-rest"]')).not.toBe(null)
      expect(query('[data-test="ui-timer-bar-collapse"]')).toBe(null)
      await click('[data-test="workout-feedback-NEGATIVE"]')

      expect((await getExercise(curls.id)).executionFeedback).toBe('NEGATIVE')
      expect(query('[data-test="workout-feedback"]')).toBe(null)
      expect(query(`[data-test="workout-exercise-${curls.id}-feedback"]`).getAttribute('aria-label')).toBe('Ausführung: Problematisch – ändern')
    })

    it('skips the feedback', async () => {
      const workout = await startDayB(2)
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${workout.sets[2].id}-toggle"]`)
      await click('[data-test="workout-feedback-skip"]')

      expect((await getExercise(curls.id)).executionFeedback).toBe(null)
      expect(query('[data-test="workout-feedback"]')).toBe(null)
    })

    it('opens the skipped feedback again from the neutral icon once all sets of the exercise are done', async () => {
      const workout = await startDayB(2)
      await mountPage(workout.id)
      expect(query(`[data-test="workout-exercise-${curls.id}-feedback"]`)).toBe(null)

      await click(`[data-test="workout-set-${workout.sets[2].id}-toggle"]`)
      await click('[data-test="workout-feedback-skip"]')
      const icon = query(`[data-test="workout-exercise-${curls.id}-feedback"]`)
      expect(icon.getAttribute('aria-label')).toBe('Ausführung bewerten')
      expect(icon.className).not.toMatch(/tone/)
      await click(`[data-test="workout-exercise-${curls.id}-feedback"]`)
      await click('[data-test="workout-feedback-POSITIVE"]')

      expect((await getExercise(curls.id)).executionFeedback).toBe('POSITIVE')
      expect(query(`[data-test="workout-exercise-${curls.id}-feedback"]`).getAttribute('aria-label')).toBe('Ausführung: Sauber – ändern')
    })

    it('changes the stored feedback from the icon of the card', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      await click(`[data-test="workout-exercise-${benchPress.id}-feedback"]`)
      expect(query('[data-test="workout-feedback-POSITIVE"]').classList).toContain('ui-list-row--selected')
      await click('[data-test="workout-feedback-NEGATIVE"]')

      expect((await getExercise(benchPress.id)).executionFeedback).toBe('NEGATIVE')
      expect((await listEntries()).at(-1)).toMatchObject({ kind: 'exerciseFeedbackPatch', payload: { feedback: 'NEGATIVE' } })
    })
  })

  describe('Pause', () => {
    it('pauses the workout and ends the running rest, then resumes', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)
      await click(`[data-test="workout-set-${workout.sets[0].id}-toggle"]`)
      await click('[data-test="ui-timer-bar-collapse"]')

      await click('[data-test="ui-timer-bar-toggle"]')

      expect(restState.value).toBe(null)
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
      expect(text('[data-test="workout-status"]')).toBe('Pausiert')
      expect(text('[data-test="workout-paused"]')).toContain('Workout pausiert')
      expect(query('[data-test="ui-timer-bar"]').classList).toContain('ui-timer-bar--paused')
      expect(query('[data-test="ui-timer-bar-toggle"]').getAttribute('aria-label')).toBe('Workout fortsetzen')
      await pass(60)
      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('0:00')

      await click('[data-test="workout-paused-resume"]')

      expect(text('[data-test="workout-status"]')).toBe('Läuft')
      expect(query('[data-test="workout-paused"]')).toBe(null)
      // The outbox merges both patches into one
      expect(await workoutPayloads()).toEqual([{ status: 'IN_PROGRESS', pausedAt: null, totalPausedMs: 60000 }])
    })

    it('pauses the workout from the expanded rest and resumes from the timer bar', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)
      await click(`[data-test="workout-set-${workout.sets[0].id}-toggle"]`)

      await click('[data-test="ui-timer-bar-toggle"]')

      expect(restState.value).toBe(null)
      expect(text('[data-test="workout-status"]')).toBe('Pausiert')
      await pass(30)
      await click('[data-test="ui-timer-bar-toggle"]')
      await pass(5)

      expect(text('[data-test="workout-status"]')).toBe('Läuft')
      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('0:05')
      expect(query('[data-test="ui-timer-bar"]').classList).not.toContain('ui-timer-bar--paused')
    })
  })

  describe('Finish and abandon', () => {
    it('abandons the workout after the confirmation and shows the summary', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      await click('[data-test="workout-abandon"]')
      expect(text('[data-test="workout-abandon-dialog-title"]')).toBe('Workout abbrechen?')
      await click('[data-test="workout-abandon-dialog-confirm"]')

      expect((await getWorkout(workout.id)).status).toBe('ABANDONED')
      expect(text('[data-test="summary-status"]')).toBe('Abgebrochen')
    })

    it('abandons a paused workout from the banner', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)
      await click('[data-test="ui-timer-bar-toggle"]')

      await click('[data-test="workout-paused-abandon"]')
      await click('[data-test="workout-abandon-dialog-confirm"]')

      expect((await getWorkout(workout.id)).status).toBe('ABANDONED')
    })

    it('lists the open sets before finishing and keeps training on request', async () => {
      const workout = await startDayB(4)
      await mountPage(workout.id)

      await click('[data-test="workout-end"]')

      expect(text('[data-test="workout-finish-dialog-message"]')).toBe('2 Sätze sind noch offen. Sie bleiben offen und zählen nicht.')
      // open sets are grouped per exercise
      expect(text(`[data-test="workout-open-sets-${benchPress.id}-label"]`)).toBe(benchPress.name)
      expect(text(`[data-test="workout-open-sets-${benchPress.id}-description"]`)).toBe('Sätze 2, 3')
      await click('[data-test="workout-finish-dialog-cancel"]')

      expect((await getWorkout(workout.id)).status).toBe('IN_PROGRESS')
    })

    it('finishes with open sets, ends the rest and shows the summary with "Fertig"', async () => {
      const workout = await startDayB(3)
      const router = await mountPage(workout.id)
      await click(`[data-test="workout-set-${workout.sets[3].id}-toggle"]`)

      await click('[data-test="workout-end"]')
      await click('[data-test="workout-finish-dialog-confirm"]')

      const stored = await getWorkout(workout.id)
      expect(stored.status).toBe('COMPLETED')
      expect(stored.sets.filter(set => set.completedAt == null)).toHaveLength(2)
      expect(restState.value).toBe(null)
      expect(text('[data-test="summary-status"]')).toBe('Abgeschlossen')
      expect(query('[data-test="workout-back"]')).toBe(null)

      await click('[data-test="summary-done"]')

      expect(router.currentRoute.value.path).toBe('/training')
    })

    it('finishes without a question when all sets are done', async () => {
      const workout = await startDayB(6)
      await mountPage(workout.id)

      await click('[data-test="workout-end"]')

      expect(query('[data-test="workout-finish-dialog"]')).toBe(null)
      expect((await getWorkout(workout.id)).status).toBe('COMPLETED')
    })
  })

  describe('Workout from the history', () => {
    it('shows the summary with back and deletes the workout from the menu', async () => {
      const router = await mountPage(completedUpperA.id)

      expect(text('[data-test="summary-status"]')).toBe('Abgeschlossen')
      expect(query('[data-test="summary-done"]')).toBe(null)

      query('[data-test="workout-menu-trigger"]').click()
      await flushPromises()
      await click('[data-test="workout-menu-item-delete"]')
      await click('[data-test="ui-confirm-dialog-confirm"]')

      expect(await getWorkout(completedUpperA.id)).toBe(null)
      expect(router.currentRoute.value.path).toBe('/training')
    })

    it('shows a hint for a workout that is not stored', async () => {
      const router = await mountPage('missing')

      expect(text('[data-test="workout-missing"]')).toContain('Workout nicht gefunden')
      await click('[data-test="workout-missing-back"]')

      expect(router.currentRoute.value.path).toBe('/training')
    })
  })
})
