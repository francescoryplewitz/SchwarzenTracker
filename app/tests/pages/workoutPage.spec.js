import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import workoutSnapshot from '../fixtures/workoutSnapshot.json'
import { scheduledNotifications } from '../mocks/capacitor/localNotifications.js'
import AppRoot from '../../src/appRoot.vue'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { getExercise } from '../../src/exercises/exerciseStore.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getPlan } from '../../src/plans/planStore.js'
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
      expect(text('[data-test="workout-duration-time"]')).toBe('0:00')
      expect(text('[data-test="workout-set-legend-prefilled"]')).toBe('80kgvorbelegt')
      expect(query('[data-test="workout-set-legend-prefilled-sample"]').classList).toContain('ui-value-button--prefilled')
      expect(text('[data-test="workout-set-legend-entered"]')).toBe('80kgeingetragen')
      expect(query('[data-test="workout-set-legend-entered-sample"]').classList).not.toContain('ui-value-button--prefilled')
      expect(query('[data-test="ui-nav-pill-training"]')).toBe(null)

      await pass(65)

      expect(text('[data-test="workout-duration-time"]')).toBe('1:05')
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
      expect(text('[data-test="ui-app-page-floating"] [data-test="ui-rest-timer-value"]')).toBe('01:30')
      expect(text('[data-test="ui-rest-timer-total"]')).toBe('von 1:30')
      expect(scheduledNotifications()[0].body).toBe(`Zeit für Satz ${secondCurl.setNumber} · ${curls.name}`)

      await click('[data-test="ui-rest-timer-toggle"]')
      await pass(30)
      expect(text('[data-test="ui-rest-timer-value"]')).toBe('01:30')
      expect(scheduledNotifications()).toEqual([])
      await click('[data-test="ui-rest-timer-toggle"]')

      await click('[data-test="ui-rest-timer-plus"]')
      expect(restState.value.totalSeconds).toBe(105)
      await click('[data-test="ui-rest-timer-minus"]')
      expect(restState.value.totalSeconds).toBe(90)
      await click('[data-test="ui-rest-timer-collapse"]')
      await pass(5)

      expect(text('[data-test="ui-rest-timer-value"]')).toBe('01:25')
      expect(query('[data-test="ui-rest-timer-skip"]')).toBe(null)
      await click('[data-test="ui-rest-timer"]')

      await click('[data-test="ui-rest-timer-skip"]')
      expect(restState.value).toBe(null)
      expect(query('[data-test="ui-rest-timer"]')).toBe(null)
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
  })

  describe('Feedback', () => {
    it('asks for the feedback after the last set of an exercise and stores the choice', async () => {
      const workout = await startDayB(2)
      await mountPage(workout.id)

      await click(`[data-test="workout-set-${workout.sets[2].id}-toggle"]`)

      expect(query('[data-test="ui-rest-timer"]')).not.toBe(null)
      expect(query('[data-test="ui-rest-timer-collapse"]')).toBe(null)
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
      await click('[data-test="ui-rest-timer-collapse"]')

      await click('[data-test="workout-duration-toggle"]')

      expect(restState.value).toBe(null)
      expect(query('[data-test="ui-rest-timer"]')).toBe(null)
      expect(text('[data-test="workout-status"]')).toBe('Pausiert')
      expect(text('[data-test="workout-paused"]')).toContain('Workout pausiert')
      await pass(60)
      expect(text('[data-test="workout-duration-time"]')).toBe('0:00')

      await click('[data-test="workout-paused-resume"]')

      expect(text('[data-test="workout-status"]')).toBe('Läuft')
      expect(query('[data-test="workout-paused"]')).toBe(null)
      // The outbox merges both patches into one
      expect(await workoutPayloads()).toEqual([{ status: 'IN_PROGRESS', pausedAt: null, totalPausedMs: 60000 }])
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
      await click('[data-test="workout-duration-toggle"]')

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
