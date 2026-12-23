import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import workoutSnapshot from '../fixtures/workoutSnapshot.json'
import { activityCalls } from '../mocks/capacitor/workoutActivity.js'
import '../../src/session/currentUser.js'
import { runStatement } from '../../src/offline/database.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { clearRest, restState } from '../../src/workouts/restTimer.js'
import { getWorkout } from '../../src/workouts/workoutStore.js'
import {
  click, mountPage, pass, payloadsOf, query, startDayB, startTime, stepBack, stepForward, text
} from '../setup/workoutPage.js'

const [, ownPlan] = planSnapshot
const [benchPress, curls] = exerciseSnapshot
const [, completedUpperA] = workoutSnapshot

const stepTitle = () => `${text('[data-test="workout-step-title"]')} · ${text('[data-test="workout-step-heading"]')}`
const dots = () => Array.from(document.querySelectorAll('[data-test^="workout-step-dots-dot-"]')).map(dot => dot.className.match(/--(\w+)/)[1])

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
    it('shows plan, the ticking duration and the guided view with a neutral "Beenden", day and status only in the overview', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      expect(text('[data-test="ui-app-page-header-title"]')).toBe(ownPlan.name)
      expect(query('[data-test="workout-day"]')).toBe(null)
      expect(query('[data-test="workout-status"]')).toBe(null)
      expect(text('[data-test="ui-app-page-floating"] [data-test="ui-timer-bar-duration"]')).toBe('0:00')
      expect(query('[data-test="ui-timer-bar-toggle"]').getAttribute('aria-label')).toBe('Workout pausieren')
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
      expect(query('[data-test="workout-end"]').classList).toContain('ui-action-button--secondary')
      expect(query('[data-test="ui-nav-pill-training"]')).toBe(null)
      expect(query('[data-test="workout-view"]').getAttribute('aria-label')).toBe('Übersicht')
      expect(query('[data-test="workout-step"]')).not.toBe(null)
      expect(query('[data-test="workout-overview"]')).toBe(null)

      await pass(65)

      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('1:05')
    })

    it('switches to the overview in the route and back without a history entry', async () => {
      const workout = await startDayB()
      const router = await mountPage(workout.id)

      await click('[data-test="workout-view"]')

      expect(router.currentRoute.value.query).toEqual({ view: 'overview' })
      expect(query('[data-test="workout-overview"]')).not.toBe(null)
      expect(query('[data-test="workout-step"]')).toBe(null)
      expect(text('[data-test="ui-app-page-header-badges"] [data-test="workout-day"]')).toBe('Tag B')
      expect(text('[data-test="ui-app-page-header-badges"] [data-test="workout-status"]')).toBe('Läuft')

      await click('[data-test="workout-view"]')

      expect(router.currentRoute.value.query).toEqual({})
      expect(query('[data-test="workout-step"]')).not.toBe(null)

      await click('[data-test="workout-back"]')

      expect(router.currentRoute.value.path).toBe('/training')
      expect((await getWorkout(workout.id)).status).toBe('IN_PROGRESS')
    })

    it('opens the overview from the route', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      expect(query('[data-test="workout-view"]').getAttribute('aria-label')).toBe('Geführt')
      expect(query('[data-test="workout-view"]').classList).toContain('ui-icon-button--tint')
      expect(query('[data-test="workout-overview"]')).not.toBe(null)
    })
  })

  describe('Guided view', () => {
    it('starts on the first open step, the warm-up of the first exercise, which forward skips', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      expect(text('[data-test="workout-guided-exercise"]')).toBe('Übung 1 von 2')
      expect(text('[data-test="workout-guided-sets"]')).toBe('0 von 6 Sätzen')
      expect(query('[data-test="workout-guided-progress"]').getAttribute('aria-valuenow')).toBe('0')
      expect(stepTitle()).toBe(`${curls.name} · Aufwärmen`)
      expect(text('[data-test="workout-step-meta"]')).toBe('3 Sätze · Pause 1:30')
      expect(text('[data-test="workout-step-target"]')).toBe('Vor Satz 1 · danach Pause 1:30')
      expect(text('[data-test="workout-step-hint"]')).toContain('Mach ein paar leichte Sätze')
      expect(query('[data-test="workout-step-dots-icon"]').classList).toContain('ui-step-dots__icon--current')
      expect(dots()).toEqual(['open', 'open', 'open'])
      expect(text('[data-test="workout-step-next"]')).toBe('Satz 1 · 10–12 Wdh.')
      expect(query('[data-test="workout-guided-check"]').getAttribute('aria-label')).toBe('Aufwärmen abhaken')
      expect(query('[data-test="workout-step-swipe-back"]')).toBe(null)
      // One bar: back of the page and the main action as a symbol sit in the timer bar
      expect(query('[data-test="ui-timer-bar"] [data-test="workout-guided-check"]').classList).toContain('ui-icon-button--solid')
      expect(query('[data-test="ui-timer-bar"] [data-test="workout-back"]').classList).toContain('ui-icon-button--outline')

      await stepForward()

      expect(stepTitle()).toBe(`${curls.name} · Satz 1 von 3`)
      expect(text('[data-test="workout-step-target"]')).toBe('Ziel 10–12 Wdh.')
      expect(text('[data-test="workout-step-weight"]')).toBe('12,5kg')
      expect(query('[data-test="workout-step-weight"]').classList).toContain('ui-value-button--large')
      expect(query('[data-test="workout-step-weight"]').classList).toContain('ui-value-button--plain')
      expect(query('[data-test="workout-step-weight"]').classList).toContain('ui-value-button--prefilled')
      expect(text('[data-test="workout-step-reps"]')).toBe('10Wdh.')
      expect(dots()).toEqual(['current', 'open', 'open'])
      expect(text('[data-test="workout-step-next"]')).toBe('Satz 2 · 10–12 Wdh.')
      expect(await payloadsOf('workoutExercisePatch')).toEqual([])
    })

    it('checks the warm-up off, starts its rest and moves on to set 1', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)

      await click('[data-test="workout-guided-check"]')

      expect(await payloadsOf('workoutExercisePatch')).toEqual([{ warmupCompletedAt: startTime.toISOString() }])
      expect(restState.value).toMatchObject({ kind: 'warmup', totalSeconds: 90, next: { setNumber: 1, exerciseName: curls.name } })
      // The rest stays collapsed in the guided view, the panel would cover the step
      expect(query('[data-test="ui-timer-bar-rest"]')).not.toBe(null)
      expect(query('[data-test="ui-timer-bar-collapse"]')).toBe(null)
      expect(stepTitle()).toBe(`${curls.name} · Satz 1 von 3`)
      // While the rest shows the main action is an icon only
      expect(query('[data-test="workout-guided-check"]').classList).toContain('ui-icon-button--solid')
      expect(query('[data-test="workout-guided-check"]').getAttribute('aria-label')).toBe('Satz abhaken')
      expect(query('[data-test="workout-step-dots-icon"]').classList).toContain('ui-step-dots__icon--done')

      await stepBack()

      expect(stepTitle()).toBe(`${curls.name} · Aufwärmen`)
      expect(query('[data-test="workout-guided-uncheck"]').getAttribute('aria-label')).toBe('Haken entfernen')
      await click('[data-test="workout-guided-uncheck"]')

      expect(await payloadsOf('workoutExercisePatch')).toEqual([{ warmupCompletedAt: null }])
      expect(restState.value).toBe(null)
      expect(query('[data-test="workout-guided-check"]').getAttribute('aria-label')).toBe('Aufwärmen abhaken')
    })

    it('checks a set off, starts the rest and moves on to the next open step', async () => {
      const workout = await startDayB(1)
      const [, secondCurl] = workout.sets
      await mountPage(workout.id)
      expect(stepTitle()).toBe(`${curls.name} · Satz 2 von 3`)
      expect(query('[data-test="workout-step-dots-icon"]')).toBe(null)
      expect(dots()).toEqual(['done', 'current', 'open'])
      expect(query('[data-test="workout-step-sides"]')).toBe(null)
      expect(text('[data-test="workout-step-target"]')).toBe('Ziel 10–12 Wdh.')

      await click('[data-test="workout-guided-check"]')

      expect((await getWorkout(workout.id)).sets[1].completedAt).toBe(startTime.toISOString())
      expect(await payloadsOf('workoutSetPatch')).toContainEqual({ completedAt: startTime.toISOString() })
      expect(restState.value).toMatchObject({ kind: 'set', setId: secondCurl.id, totalSeconds: 90, next: { setNumber: 3, exerciseName: curls.name } })
      expect(query('[data-test="ui-timer-bar-rest"]')).not.toBe(null)
      expect(query('[data-test="ui-timer-bar-collapse"]')).toBe(null)
      expect(stepTitle()).toBe(`${curls.name} · Satz 3 von 3`)
      expect(text('[data-test="workout-guided-sets"]')).toBe('2 von 6 Sätzen')
      expect(text('[data-test="workout-step-next"]')).toBe(`${benchPress.name} · 3 Sätze`)
    })

    it('walks back to a done step, where the main action removes the check, and forward again', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)

      await stepBack()

      expect(stepTitle()).toBe(`${curls.name} · Satz 1 von 3`)
      expect(query('[data-test="workout-guided-check"]')).toBe(null)
      expect(query('[data-test="workout-guided-uncheck"]').classList).toContain('ui-icon-button--outline')
      expect(query('[data-test="workout-step-weight"]').classList).not.toContain('ui-value-button--prefilled')
      expect(await payloadsOf('workoutSetPatch')).toHaveLength(1)

      await stepForward()
      expect(stepTitle()).toBe(`${curls.name} · Satz 2 von 3`)
      await stepBack()
      await click('[data-test="workout-guided-uncheck"]')

      expect((await getWorkout(workout.id)).sets[0].completedAt).toBe(null)
      expect(stepTitle()).toBe(`${curls.name} · Satz 1 von 3`)
      expect(query('[data-test="workout-guided-check"]').getAttribute('aria-label')).toBe('Satz abhaken')
      expect(restState.value).toBe(null)
    })

    it('asks for the feedback after the last set of an exercise and continues with the next exercise', async () => {
      const workout = await startDayB(2)
      await mountPage(workout.id)

      await click('[data-test="workout-guided-check"]')

      expect(text('[data-test="workout-feedback-title"]')).toBe(`Wie war Deine Ausführung bei ${curls.name}?`)
      expect(restState.value).toMatchObject({ next: { setNumber: 1, exerciseName: benchPress.name } })
      expect(query('[data-test="ui-timer-bar-collapse"]')).toBe(null)
      await click('[data-test="workout-feedback-skip"]')

      expect(stepTitle()).toBe(`${benchPress.name} · Aufwärmen`)
      expect(text('[data-test="workout-guided-exercise"]')).toBe('Übung 2 von 2')
    })

    it('saves a weight on "Fertig" and shows it as entered', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)

      await click('[data-test="workout-step-weight"]')
      expect(text('[data-test="workout-picker-title"]')).toBe('Gewicht · Satz 2')
      expect(document.body.textContent).toContain(`${curls.name} · 0 bis 500 kg · Gespeichert wird mit „Fertig“`)
      await click('[data-test="workout-picker-display"]')
      const input = query('[data-test="workout-picker-input"]')
      input.value = '22,5'
      input.dispatchEvent(new Event('input'))
      input.dispatchEvent(new Event('blur'))
      await flushPromises()
      await click('[data-test="workout-picker-done"]')

      expect(await payloadsOf('workoutSetPatch')).toContainEqual({ weight: 22.5 })
      expect(text('[data-test="workout-step-weight"]')).toBe('22,5kg')
      expect(query('[data-test="workout-step-weight"]').classList).not.toContain('ui-value-button--prefilled')
      expect(query('[data-test="workout-step-reps"]').classList).toContain('ui-value-button--prefilled')
    })

    it('shows that every set is done and finishes the workout from the card', async () => {
      const workout = await startDayB(5)
      await mountPage(workout.id)
      expect(stepTitle()).toBe(`${benchPress.name} · Satz 3 von 3`)
      expect(text('[data-test="workout-step-next"]')).toBe('Workout beenden')

      await click('[data-test="workout-guided-check"]')
      await click('[data-test="workout-feedback-skip"]')

      expect(restState.value).toBe(null)
      expect(text('[data-test="workout-done-title"]')).toBe('Alle Sätze erledigt')
      expect(text('[data-test="workout-guided-sets"]')).toBe('6 von 6 Sätzen')
      expect(query('[data-test="workout-guided-exercise"]')).toBe(null)
      expect(query('[data-test="workout-step-swipe-forward"]')).toBe(null)

      await stepBack()
      expect(stepTitle()).toBe(`${benchPress.name} · Satz 3 von 3`)
      await stepForward()
      await click('[data-test="workout-guided-finish"]')

      expect(query('[data-test="workout-finish-dialog"]')).toBe(null)
      expect((await getWorkout(workout.id)).status).toBe('COMPLETED')
      expect(text('[data-test="summary-status"]')).toBe('Abgeschlossen')
    })

    it('guides through a workout started before the warm-up was stored, without warm-up steps', async () => {
      const workout = await startDayB()
      await runStatement('DELETE FROM workoutExercises WHERE workoutId = ?', [workout.id])
      await mountPage(workout.id)

      expect(stepTitle()).toBe(`${curls.name} · Satz 1 von 3`)
      expect(query('[data-test="workout-step-dots-icon"]')).toBe(null)
    })
  })

  describe('Live Activity', () => {
    it('follows the running workout, keeps it when the page is left and ends it when the workout is finished', async () => {
      const workout = await startDayB(1)
      const router = await mountPage(workout.id)

      await click('[data-test="workout-guided-check"]')

      expect(activityCalls().at(-1)).toMatchObject({
        method: 'show', payload: { setsText: '2/6 Sätze', elapsedTitle: 'Workout', nextText: `Satz 3 · ${curls.name}`, rest: { label: 'Pause' } }
      })

      await click('[data-test="workout-back"]')

      expect(activityCalls().map(({ method }) => method)).not.toContain('end')

      await router.push({ path: `/training/workouts/${workout.id}`, query: { view: 'overview' } })
      await flushPromises()
      await click('[data-test="workout-abandon"]')
      await click('[data-test="workout-abandon-dialog-confirm"]')

      expect(activityCalls().at(-1)).toEqual({ method: 'end' })
    })
  })

  describe('Pause', () => {
    it('pauses the workout and ends the running rest, then resumes from the banner of either view', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)
      await click('[data-test="workout-guided-check"]')

      await click('[data-test="ui-timer-bar-toggle"]')

      expect(restState.value).toBe(null)
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
      expect(text('[data-test="workout-paused"]')).toContain('Workout pausiert')
      expect(query('[data-test="ui-timer-bar"]').classList).toContain('ui-timer-bar--paused')
      expect(query('[data-test="ui-timer-bar-toggle"]').getAttribute('aria-label')).toBe('Workout fortsetzen')
      await pass(60)
      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('0:00')
      await click('[data-test="workout-view"]')
      expect(text('[data-test="workout-status"]')).toBe('Pausiert')
      expect(text('[data-test="workout-paused"]')).toContain('Workout pausiert')

      await click('[data-test="workout-paused-resume"]')

      expect(text('[data-test="workout-status"]')).toBe('Läuft')
      expect(query('[data-test="workout-paused"]')).toBe(null)
      // The outbox merges both patches into one
      expect(await payloadsOf('workoutPatch')).toEqual([{ status: 'IN_PROGRESS', pausedAt: null, totalPausedMs: 60000 }])
    })

    it('checks a step of a paused workout without starting a rest and resumes from the timer bar', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)
      await click('[data-test="ui-timer-bar-toggle"]')

      await click('[data-test="workout-guided-check"]')

      expect((await getWorkout(workout.id)).exercises.find(item => item.exerciseId === curls.id).warmupCompletedAt).toBe(startTime.toISOString())
      expect(restState.value).toBe(null)
      await click('[data-test="workout-guided-check"]')
      expect(restState.value).toBe(null)
      await pass(30)
      await click('[data-test="ui-timer-bar-toggle"]')
      await pass(5)

      expect(query('[data-test="workout-paused"]')).toBe(null)
      expect(text('[data-test="ui-timer-bar-duration"]')).toBe('0:05')
      expect(query('[data-test="ui-timer-bar"]').classList).not.toContain('ui-timer-bar--paused')
    })
  })

  describe('Finish and abandon', () => {
    it('abandons the workout from the overview after the confirmation and shows the summary', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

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
      await stepForward()
      await click('[data-test="workout-guided-check"]')
      expect(restState.value).not.toBe(null)

      await click('[data-test="workout-end"]')
      await click('[data-test="workout-finish-dialog-confirm"]')

      const stored = await getWorkout(workout.id)
      expect(stored.status).toBe('COMPLETED')
      expect(stored.sets.filter(set => set.completedAt == null)).toHaveLength(2)
      expect(restState.value).toBe(null)
      expect(text('[data-test="summary-status"]')).toBe('Abgeschlossen')
      expect(query('[data-test="workout-back"]')).toBe(null)
      expect(query('[data-test="ui-action-bar"]')).toBe(null)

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

      expect(text('[data-test="ui-app-page-header-title"]')).toBe(completedUpperA.planName)
      expect(text('[data-test="ui-app-page-header-subtitle"]')).toBe(new Intl.DateTimeFormat('de', {
        weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
      }).format(new Date(completedUpperA.startedAt)))
      expect(text('[data-test="summary-status"]')).toBe('Abgeschlossen')
      expect(text('[data-test="summary-day"]')).toBe('Tag A')
      expect(query('[data-test="ui-action-bar"]')).not.toBe(null)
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
