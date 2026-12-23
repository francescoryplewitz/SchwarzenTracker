import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUiToast } from '@schwarzentracker/ui-kit'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import '../../src/session/currentUser.js'
import { runStatement } from '../../src/offline/database.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { clearRest, restState } from '../../src/workouts/restTimer.js'
import { getWorkout } from '../../src/workouts/workoutStore.js'
import {
  click, entriesOf, menuKeys, mountPage, payloadsOf, query, selectMenu, startDayB, startTime, stepBack, stepForward, storedStructure, swipe, text
} from '../setup/workoutPage.js'

const [benchPress, curls, legExtension] = exerciseSnapshot

const stepTitle = () => `${text('[data-test="workout-step-title"]')} · ${text('[data-test="workout-step-heading"]')}`
const dots = () => document.querySelectorAll('[data-test^="workout-step-dots-dot-"]').length
const workoutExerciseOf = (workout, exercise) => workout.exercises.find(item => item.exerciseId === exercise.id)

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] })
  vi.setSystemTime(startTime)
  await syncNow()
})

afterEach(async () => {
  useUiToast().hide()
  await clearRest()
  await stopSync()
  vi.useRealTimers()
})

// Structure changes from the menu of the guided step and the exercise details
describe('WorkoutPage guided view: menu of the step', () => {
  describe('Später machen', () => {
    it('moves the exercise behind the next one with open sets and continues there, undo restores order and step', async () => {
      const workout = await startDayB(1)
      const order = [workoutExerciseOf(workout, curls).id, workoutExerciseOf(workout, benchPress).id]
      await mountPage(workout.id)
      expect(stepTitle()).toBe(`${curls.name} · Satz 2 von 3`)

      await selectMenu('workout-step-menu', 'later')

      expect(stepTitle()).toBe(`${benchPress.name} · Aufwärmen`)
      expect(text('[data-test="workout-guided-exercise"]')).toBe('Übung 1 von 2')
      expect(text('[data-test="ui-toast-message"]')).toBe(`${curls.name} kommt nach ${benchPress.name}`)
      expect((await storedStructure(workout)).map(([exerciseId]) => exerciseId)).toEqual([benchPress.id, curls.id])
      expect(await payloadsOf('workoutOrderPatch')).toEqual([{ ids: [order[1], order[0]] }])

      await click('[data-test="ui-toast-action"]')

      expect(stepTitle()).toBe(`${curls.name} · Satz 2 von 3`)
      expect((await storedStructure(workout)).map(([exerciseId]) => exerciseId)).toEqual([curls.id, benchPress.id])
      // The outbox merges both orders into the last one
      expect(await payloadsOf('workoutOrderPatch')).toEqual([{ ids: order }])
    })

    it('takes an earlier exercise when no later one has open sets', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')
      await click(`[data-test="workout-exercise-${benchPress.id}"]`)
      await click(`[data-test="workout-exercise-${benchPress.id}-menu-trigger"]`)
      await click(`[data-test="workout-exercise-${benchPress.id}-menu-item-continue"]`)
      expect(stepTitle()).toBe(`${benchPress.name} · Aufwärmen`)

      await selectMenu('workout-step-menu', 'later')

      expect(stepTitle()).toBe(`${curls.name} · Aufwärmen`)
      expect((await storedStructure(workout)).map(([exerciseId]) => exerciseId)).toEqual([curls.id, benchPress.id])
    })

    it('leads the running rest to the first set of the exercise that is next now', async () => {
      const workout = await startDayB(2)
      const [, , thirdCurl, firstBench] = workout.sets
      await mountPage(workout.id, 'overview')
      await click('[data-test="workout-add-exercise"]')
      await click(`[data-test="exercise-picker-row-${legExtension.id}"]`)
      await click('[data-test="workout-view"]')
      await click('[data-test="workout-guided-check"]')
      expect(stepTitle()).toBe(`${benchPress.name} · Aufwärmen`)
      expect(restState.value).toMatchObject({ setId: thirdCurl.id, next: { setId: firstBench.id } })

      await selectMenu('workout-step-menu', 'later')

      expect(stepTitle()).toBe(`${legExtension.name} · Aufwärmen`)
      expect(restState.value).toMatchObject({ setId: thirdCurl.id, next: { setId: (await getWorkout(workout.id)).sets.find(set => set.exerciseId === legExtension.id).id, setNumber: 1, exerciseName: legExtension.name } })
    })

    it('is not offered when no other exercise has open sets', async () => {
      const workout = await startDayB(3)
      await mountPage(workout.id)

      expect(stepTitle()).toBe(`${benchPress.name} · Aufwärmen`)
      expect(await menuKeys('workout-step-menu')).toEqual(['add-set'])

      // The first touch only closes the open menu
      await stepForward()
      await stepForward()

      expect(await menuKeys('workout-step-menu')).toEqual(['add-set', 'remove-set'])
    })
  })

  describe('Sets', () => {
    it('adds a set with the values of the last set of the exercise', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)
      expect(await menuKeys('workout-step-menu')).toEqual(['later', 'switch-mode', 'add-set', 'remove-set'])

      await selectMenu('workout-step-menu', 'add-set')

      expect(stepTitle()).toBe(`${curls.name} · Satz 2 von 4`)
      expect(dots()).toBe(4)
      expect(text('[data-test="workout-guided-sets"]')).toBe('1 von 7 Sätzen')
      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2, 3, 4]], [benchPress.id, [1, 2, 3]]])
      expect((await payloadsOf('workoutSetCreate'))[0]).toMatchObject({ exerciseId: curls.id, setNumber: 4, reps: 12, targetMinReps: 10, completedAt: null })
    })

    it('removes an open set without a question and shows the set that took its place', async () => {
      const workout = await startDayB(1)
      const [, secondCurl, thirdCurl] = workout.sets
      await mountPage(workout.id)
      expect(query('[data-test="workout-step-menu-trigger"]')).not.toBe(null)

      await click('[data-test="workout-step-menu-trigger"]')
      expect(text('[data-test="workout-step-menu-item-remove-set"]')).toBe('Satz 2 entfernen')
      await click('[data-test="workout-step-menu-item-remove-set"]')

      expect(query('[data-test="workout-remove-dialog"]')).toBe(null)
      expect(stepTitle()).toBe(`${curls.name} · Satz 2 von 2`)
      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2]], [benchPress.id, [1, 2, 3]]])
      expect((await entriesOf('workoutSetDelete')).map(entry => entry.entityId)).toEqual([secondCurl.id])
      await click('[data-test="workout-guided-check"]')
      expect(restState.value).toMatchObject({ setId: thirdCurl.id })
    })

    it('asks before a checked set is removed', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)
      await stepBack()

      await selectMenu('workout-step-menu', 'remove-set')

      expect(text('[data-test="workout-remove-dialog-title"]')).toBe('Satz 1 entfernen?')
      expect(text('[data-test="workout-remove-dialog-message"]')).toBe('Der begonnene Satz geht verloren. Dein Trainingsplan bleibt unverändert.')
      await click('[data-test="workout-remove-dialog-cancel"]')
      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2, 3]], [benchPress.id, [1, 2, 3]]])

      await selectMenu('workout-step-menu', 'remove-set')
      await click('[data-test="workout-remove-dialog-confirm"]')

      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2]], [benchPress.id, [1, 2, 3]]])
      expect(stepTitle()).toBe(`${curls.name} · Satz 1 von 2`)
      expect(text('[data-test="workout-guided-sets"]')).toBe('0 von 5 Sätzen')
      expect(query('[data-test="workout-guided-check"]').getAttribute('aria-label')).toBe('Satz abhaken')
    })

    it('continues with the next open step after the last set of the exercise was removed', async () => {
      const workout = await startDayB(2)
      await mountPage(workout.id)
      expect(stepTitle()).toBe(`${curls.name} · Satz 3 von 3`)

      await selectMenu('workout-step-menu', 'remove-set')

      expect(stepTitle()).toBe(`${benchPress.name} · Aufwärmen`)
      expect(text('[data-test="workout-guided-sets"]')).toBe('2 von 5 Sätzen')
    })

    it('keeps the only set of an exercise', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)
      await stepForward()

      await selectMenu('workout-step-menu', 'remove-set')
      await selectMenu('workout-step-menu', 'remove-set')

      expect(stepTitle()).toBe(`${curls.name} · Satz 1 von 1`)
      expect(await menuKeys('workout-step-menu')).toEqual(['later', 'switch-mode', 'add-set'])
    })
  })

  describe('Rest', () => {
    it('ends the rest that leads to the removed set', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)
      await click('[data-test="workout-guided-check"]')
      expect(restState.value).toMatchObject({ next: { setId: workout.sets[2].id, setNumber: 3, exerciseName: curls.name } })

      await selectMenu('workout-step-menu', 'remove-set')

      expect(restState.value).toBe(null)
      expect(query('[data-test="ui-timer-bar-rest"]')).toBe(null)
    })

    it('ends the rest of the removed set', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)
      await click('[data-test="workout-guided-check"]')
      await stepBack()

      await selectMenu('workout-step-menu', 'remove-set')
      await click('[data-test="workout-remove-dialog-confirm"]')

      expect(restState.value).toBe(null)
    })

    it('keeps the rest when a set of another exercise is removed', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)
      await click('[data-test="workout-guided-check"]')
      await stepForward()
      await stepForward()
      expect(stepTitle()).toBe(`${benchPress.name} · Satz 1 von 3`)

      await selectMenu('workout-step-menu', 'remove-set')

      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2, 3]], [benchPress.id, [1, 2]]])
      expect(restState.value).toMatchObject({ next: { setNumber: 3, exerciseName: curls.name } })
    })
  })

  describe('Swipe', () => {
    it('goes forward on a swipe to the left and back on a swipe to the right, not before the first step', async () => {
      const workout = await startDayB()
      await mountPage(workout.id)
      expect(stepTitle()).toBe(`${curls.name} · Aufwärmen`)

      await swipe(100, 300)
      expect(stepTitle()).toBe(`${curls.name} · Aufwärmen`)

      await swipe(300, 100)
      expect(stepTitle()).toBe(`${curls.name} · Satz 1 von 3`)

      await swipe(100, 300)
      expect(stepTitle()).toBe(`${curls.name} · Aufwärmen`)
    })

    it('stays on the end of a finished workout on a swipe to the left and goes back on a swipe to the right', async () => {
      const workout = await startDayB(6)
      await mountPage(workout.id)
      expect(query('[data-test="workout-done"]')).not.toBe(null)

      await swipe(300, 100)
      expect(query('[data-test="workout-done"]')).not.toBe(null)

      await swipe(100, 300)
      expect(stepTitle()).toBe(`${benchPress.name} · Satz 3 von 3`)
    })
  })

  describe('Exercise details', () => {
    it('shows the exercise as head with its muscles and a small muscle figure, which opens the details and their notes', async () => {
      const workout = await startDayB(3)
      await mountPage(workout.id)
      expect(text('[data-test="workout-step-muscles"]')).toBe('Brust · Schultern · Trizeps')
      expect(query('[data-test="workout-step-details"] [data-test="workout-step-muscle-map-front-CHEST"]').classList).toContain('muscle-map__muscle--active')
      expect(query('[data-test="workout-step-details"] figcaption')).toBe(null)

      await click('[data-test="workout-step-details"]')

      expect(text('[data-test="workout-details-title"]')).toBe(benchPress.name)
      await click('[data-test="workout-details-notes-open"]')

      expect(text('[data-test="exercise-notes-title"]')).toBe(`Notizen · ${benchPress.name}`)
      expect(query('[data-test="workout-details"]')).not.toBe(null)
    })

    it('shows the execution feedback last given for the exercise in the head', async () => {
      const workout = await startDayB(3)
      await mountPage(workout.id)

      expect(text('[data-test="workout-step-feedback"]')).toBe('Ausführung zuletzt: Sauber')
      expect(query('[data-test="workout-step-feedback"] .workout-feedback--POSITIVE')).not.toBe(null)
    })

    it('offers to add a note while the exercise has none', async () => {
      const workout = await startDayB(1)
      await mountPage(workout.id)

      expect(query('[data-test="workout-step-feedback"]')).toBe(null)

      expect(text('[data-test="workout-step-note"]')).toContain('Notizen')
      expect(text('[data-test="workout-step-note-text"]')).toBe('Notiz hinzufügen')
    })

    it('shows the latest note of the exercise below the step, a tap opens the notes', async () => {
      const workout = await startDayB(3)
      await mountPage(workout.id)

      expect(text('[data-test="workout-step-note"]')).toContain('Notiz · ')
      expect(text('[data-test="workout-step-note-text"]')).toBe('Griff etwas enger, Ellbogen tiefer')

      await click('[data-test="workout-step-note"]')

      expect(text('[data-test="exercise-notes-title"]')).toBe(`Notizen · ${benchPress.name}`)
    })

    it('offers no menu for a workout started before workout exercises were stored', async () => {
      const workout = await startDayB(1)
      await runStatement('DELETE FROM workoutExercises WHERE workoutId = ?', [workout.id])
      await mountPage(workout.id)

      expect(stepTitle()).toBe(`${curls.name} · Satz 2 von 3`)
      expect(query('[data-test="workout-step-details"]')).not.toBe(null)
      expect(query('[data-test="workout-step-menu-trigger"]')).toBe(null)
    })

    it('offers no details for an exercise that is not stored', async () => {
      const workout = await startDayB(1)
      await runStatement('DELETE FROM exercises WHERE id = ?', [curls.id])
      await mountPage(workout.id)

      expect(stepTitle()).toBe('Unbekannte Übung · Satz 2 von 3')
      expect(query('[data-test="workout-step-details"]')).toBe(null)
      expect(query('[data-test="workout-step-muscles"]')).toBe(null)
      expect(query('[data-test="workout-step-note"]')).toBe(null)
      expect(query('[data-test="workout-step-menu-trigger"]')).not.toBe(null)
    })
  })
})
