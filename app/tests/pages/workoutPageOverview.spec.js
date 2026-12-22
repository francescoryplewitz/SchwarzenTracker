import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useUiToast } from '@schwarzentracker/ui-kit'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import '../../src/session/currentUser.js'
import { runStatement } from '../../src/offline/database.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { scheduledNotifications } from '../mocks/capacitor/localNotifications.js'
import { getPlan } from '../../src/plans/planStore.js'
import { clearRest, restState } from '../../src/workouts/restTimer.js'
import { getWorkout } from '../../src/workouts/workoutStore.js'
import {
  click, entriesOf, menuKeys, mountPage, payloadsOf, query, startDayB, startTime, storedStructure, text
} from '../setup/workoutPage.js'

const [, ownPlan] = planSnapshot
const [benchPress, curls, legExtension] = exerciseSnapshot

const rowOf = exercise => `[data-test="workout-exercise-${exercise.id}"]`
const menuOf = exercise => `workout-exercise-${exercise.id}-menu`
const expandedOf = exercise => query(`[data-test="workout-overview-expanded-${exercise.id}"]`)
const rowNames = () => Array.from(document.querySelectorAll('[data-test^="workout-exercise-"][data-test$="-label"]:not([data-test$="-warmup-label"])'))
  .map(label => label.textContent.trim())
const setNumbers = exercise => Array.from(expandedOf(exercise).querySelectorAll('[data-test^="workout-set-"][data-test$="-number"]')).map(number => number.textContent.trim())
const workoutExerciseOf = (workout, exercise) => workout.exercises.find(item => item.exerciseId === exercise.id)

// Only the open card has the menu
const openCard = async (exercise) => {
  if (!expandedOf(exercise)) {
    await click(rowOf(exercise))
  }
}

const cardMenuKeys = async (exercise) => {
  await openCard(exercise)
  return menuKeys(menuOf(exercise))
}

const selectMenu = async (exercise, key) => {
  await openCard(exercise)
  await click(`[data-test="${menuOf(exercise)}-trigger"]`)
  await click(`[data-test="${menuOf(exercise)}-item-${key}"]`)
}

const press = async (exercise, key) => {
  query(`[data-test="workout-overview-handle-${exercise.id}"]`).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await flushPromises()
}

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

describe('WorkoutPage overview', () => {
  describe('List', () => {
    it('lists the exercises with number or check, progress and rest, marks and expands the current one', async () => {
      const workout = await startDayB(3)
      await mountPage(workout.id, 'overview')

      expect(rowNames()).toEqual([curls.name, benchPress.name])
      expect(query(`[data-test="workout-exercise-${curls.id}-number"]`)).toBe(null)
      expect(query(`[data-test="workout-exercise-${curls.id}-icon"]`).classList).toContain('exercise-card-head__check')
      expect(query(`[data-test="workout-exercise-${curls.id}-dots"]`).getAttribute('aria-label')).toBe('3/3 Sätze')
      expect(text(`[data-test="workout-exercise-${curls.id}-description"]`)).toBe('Beidseitig · 3/3 Sätze Pause 1:30')
      expect(text(`[data-test="workout-exercise-${benchPress.id}-number"]`)).toBe('2')
      expect(query(`[data-test="workout-exercise-${benchPress.id}-dots"]`).getAttribute('aria-label')).toBe('0/3 Sätze')
      expect(text(`[data-test="workout-exercise-${benchPress.id}-description"]`)).toBe('Pause 3:00')
      expect(text(`[data-test="workout-exercise-${benchPress.id}-current"]`)).toBe('Jetzt')
      expect(query(`[data-test="workout-exercise-${curls.id}-current"]`)).toBe(null)
      // The feedback last given for the exercise; curls has none
      expect(query(`[data-test="workout-exercise-${benchPress.id}-feedback"]`).getAttribute('aria-label')).toBe('Ausführung zuletzt: Sauber')
      expect(query(`[data-test="workout-exercise-${benchPress.id}-feedback"]`).classList).toContain('workout-feedback--POSITIVE')
      expect(query(`[data-test="workout-exercise-${curls.id}-feedback"]`)).toBe(null)
      expect(expandedOf(curls)).toBe(null)
      expect(setNumbers(benchPress)).toEqual(['Satz 1', 'Satz 2', 'Satz 3'])
      // All sets share the target, so it stands once above them
      expect(text(`[data-test="workout-sets-${benchPress.id}-target"]`)).toBe('Ziel 8–12 Wdh. · 70 kg')
      expect(query(`[data-test="workout-set-${workout.sets[3].id}-target"]`)).toBe(null)
      expect(query(`[data-test="workout-exercise-${benchPress.id}-muscles-front-CHEST"]`).classList).toContain('muscle-map__muscle--active')
      expect(query(`[data-test="workout-set-${workout.sets[3].id}-weight"]`).classList).toContain('ui-value-button--plain')
      expect(query(`[data-test="workout-set-${workout.sets[3].id}-weight"]`).classList).toContain('ui-value-button--prefilled')
    })

    it('expands one exercise at a time on a tap and collapses it on the next', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')
      expect(expandedOf(curls)).not.toBe(null)

      await click(rowOf(benchPress))

      expect(expandedOf(curls)).toBe(null)
      expect(expandedOf(benchPress)).not.toBe(null)

      await click(rowOf(benchPress))

      expect(expandedOf(benchPress)).toBe(null)
    })

    it('offers the menu only on the open card', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      expect(query(`[data-test="${menuOf(benchPress)}-trigger"]`)).toBe(null)
      expect(query(`[data-test="${menuOf(curls)}-trigger"]`).classList).toContain('ui-icon-button--plain')
      expect(await menuKeys(menuOf(curls))).toEqual(['continue', 'notes', 'details', 'switch-mode', 'remove-last-set', 'remove-exercise'])
      expect(expandedOf(curls)).not.toBe(null)
    })

    it('continues in the guided view on the first open step of the exercise, on its first step when it is done', async () => {
      const workout = await startDayB(4)
      const router = await mountPage(workout.id, 'overview')

      await click(`[data-test="workout-exercise-${benchPress.id}-continue"]`)

      expect(router.currentRoute.value.query).toEqual({})
      expect(text('[data-test="workout-step-heading"]')).toBe('Satz 2 von 3')

      await click('[data-test="workout-view"]')
      await selectMenu(curls, 'continue')

      expect(text('[data-test="workout-step-title"]')).toBe(curls.name)
      expect(text('[data-test="workout-step-heading"]')).toBe('Satz 1 von 3')
      expect(query('[data-test="workout-guided-uncheck"]').getAttribute('aria-label')).toBe('Haken entfernen')
    })

    it('opens the notes and the details of an exercise from its menu', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      await selectMenu(benchPress, 'notes')
      expect(text('[data-test="exercise-notes-title"]')).toBe(`Notizen · ${benchPress.name}`)
      await click('[data-test="exercise-notes-close"]')

      await selectMenu(curls, 'details')
      expect(text('[data-test="workout-details-title"]')).toBe(curls.name)
    })
  })

  describe('Sets', () => {
    it('adds a set to the expanded exercise and removes the last open set without a question', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      await click(`[data-test="workout-exercise-${curls.id}-add-set"]`)

      expect(setNumbers(curls)).toEqual(['Satz 1', 'Satz 2', 'Satz 3', 'Satz 4'])
      expect(query(`[data-test="workout-exercise-${curls.id}-dots"]`).getAttribute('aria-label')).toBe('0/4 Sätze')
      expect(text(`[data-test="workout-exercise-${curls.id}-description"]`)).toBe('Beidseitig · 0/4 Sätze Pause 1:30')
      expect(await payloadsOf('workoutSetCreate')).toHaveLength(1)

      await selectMenu(curls, 'remove-last-set')

      expect(query('[data-test="workout-remove-dialog"]')).toBe(null)
      expect(setNumbers(curls)).toEqual(['Satz 1', 'Satz 2', 'Satz 3'])
      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2, 3]], [benchPress.id, [1, 2, 3]]])
    })

    it('asks before the checked last set is removed and offers no removal for a single set', async () => {
      const workout = await startDayB(3)
      await mountPage(workout.id, 'overview')

      await selectMenu(curls, 'remove-last-set')
      expect(text('[data-test="workout-remove-dialog-title"]')).toBe('Satz 3 entfernen?')
      await click('[data-test="workout-remove-dialog-confirm"]')
      await selectMenu(curls, 'remove-last-set')
      await click('[data-test="workout-remove-dialog-confirm"]')

      expect(await storedStructure(workout)).toEqual([[curls.id, [1]], [benchPress.id, [1, 2, 3]]])
      expect(query(`[data-test="workout-exercise-${curls.id}-dots"]`).getAttribute('aria-label')).toBe('1/1 Satz')
      expect(text(`[data-test="workout-exercise-${curls.id}-description"]`)).toBe('Beidseitig · 1/1 Satz Pause 1:30')
      expect(await cardMenuKeys(curls)).toEqual(['continue', 'notes', 'details', 'remove-exercise'])
    })
  })

  describe('Order', () => {
    it('saves the new order with a toast and restores the previous one on undo', async () => {
      const workout = await startDayB()
      const order = [workoutExerciseOf(workout, curls).id, workoutExerciseOf(workout, benchPress).id]
      await mountPage(workout.id, 'overview')

      await press(benchPress, 'ArrowUp')

      expect(rowNames()).toEqual([benchPress.name, curls.name])
      expect(text(`[data-test="workout-exercise-${benchPress.id}-number"]`)).toBe('1')
      expect(text('[data-test="ui-toast-message"]')).toBe(`${benchPress.name} auf Platz 1`)
      expect((await storedStructure(workout)).map(([exerciseId]) => exerciseId)).toEqual([benchPress.id, curls.id])
      expect(await payloadsOf('workoutOrderPatch')).toEqual([{ ids: [order[1], order[0]] }])
      // The guided step stays where it was
      expect(text(`[data-test="workout-exercise-${curls.id}-current"]`)).toBe('Jetzt')

      await click('[data-test="ui-toast-action"]')

      expect(rowNames()).toEqual([curls.name, benchPress.name])
      expect((await storedStructure(workout)).map(([exerciseId]) => exerciseId)).toEqual([curls.id, benchPress.id])
      expect(await payloadsOf('workoutOrderPatch')).toEqual([{ ids: order }])
    })
  })

  describe('Rest', () => {
    const addLegExtension = async () => {
      await click('[data-test="workout-add-exercise"]')
      await click(`[data-test="exercise-picker-row-${legExtension.id}"]`)
    }

    it('leads the running rest to the set that is next after the order changed, undo leads it back', async () => {
      const workout = await startDayB(2)
      const [, , thirdCurl, firstBench] = workout.sets
      await mountPage(workout.id, 'overview')
      await addLegExtension()
      const firstLeg = (await getWorkout(workout.id)).sets.find(set => set.exerciseId === legExtension.id)
      await click(rowOf(curls))
      await click(`[data-test="workout-set-${thirdCurl.id}-toggle"]`)
      expect(restState.value).toMatchObject({ setId: thirdCurl.id, next: { setId: firstBench.id, setNumber: 1, exerciseName: benchPress.name } })

      await press(legExtension, 'ArrowUp')

      expect(rowNames()).toEqual([curls.name, legExtension.name, benchPress.name])
      expect(restState.value).toMatchObject({ setId: thirdCurl.id, next: { setId: firstLeg.id, setNumber: 1, exerciseName: legExtension.name } })
      expect(scheduledNotifications()).toHaveLength(1)
      expect(scheduledNotifications()[0]).toMatchObject({ title: 'Pause vorbei', body: `Zeit für Satz 1 · ${legExtension.name}` })

      await click('[data-test="ui-toast-action"]')

      expect(restState.value).toMatchObject({ next: { setId: firstBench.id, exerciseName: benchPress.name } })
      expect(scheduledNotifications()[0]).toMatchObject({ body: `Zeit für Satz 1 · ${benchPress.name}` })
    })

    it('keeps the rest as it is when the order leaves its next set', async () => {
      const workout = await startDayB()
      const [firstCurl, secondCurl] = workout.sets
      await mountPage(workout.id, 'overview')
      await click(`[data-test="workout-set-${firstCurl.id}-toggle"]`)

      await press(benchPress, 'ArrowUp')

      expect(restState.value).toMatchObject({ setId: firstCurl.id, next: { setId: secondCurl.id, setNumber: 2, exerciseName: curls.name } })
    })
  })

  describe('Exercises', () => {
    it('adds an exercise that is not in the workout from the picker, expanded at the end, undo removes it', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      await click('[data-test="workout-add-exercise"]')

      expect(text('[data-test="exercise-picker-sheet-title"]')).toBe('Übung hinzufügen')
      expect(query(`[data-test="exercise-picker-row-${curls.id}"]`)).toBe(null)
      expect(query(`[data-test="exercise-picker-row-${benchPress.id}"]`)).toBe(null)
      await click(`[data-test="exercise-picker-row-${legExtension.id}"]`)

      expect(rowNames()).toEqual([curls.name, benchPress.name, legExtension.name])
      expect(query(`[data-test="workout-exercise-${legExtension.id}-dots"]`).getAttribute('aria-label')).toBe('0/3 Sätze')
      expect(text(`[data-test="workout-exercise-${legExtension.id}-description"]`)).toBe('Beidseitig · 0/3 Sätze Pause 2:00')
      expect(setNumbers(legExtension)).toEqual(['Satz 1', 'Satz 2', 'Satz 3'])
      expect(query(`[data-test="workout-exercise-${legExtension.id}-warmup"]`)).not.toBe(null)
      expect(text('[data-test="ui-toast-message"]')).toBe(`${legExtension.name} hinzugefügt`)
      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2, 3]], [benchPress.id, [1, 2, 3]], [legExtension.id, [1, 2, 3]]])
      const [entry] = await entriesOf('workoutExerciseCreate')
      expect(entry).toMatchObject({ parentId: workout.id, payload: { exerciseId: legExtension.id, warmupRestSeconds: 120 } })
      expect(entry.payload.sets).toHaveLength(3)

      await click('[data-test="ui-toast-action"]')

      expect(rowNames()).toEqual([curls.name, benchPress.name])
      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2, 3]], [benchPress.id, [1, 2, 3]]])
    })

    it('removes an exercise without checked sets at once and leaves the plan as it is', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')

      await selectMenu(benchPress, 'remove-exercise')

      expect(query('[data-test="workout-remove-dialog"]')).toBe(null)
      expect(rowNames()).toEqual([curls.name])
      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2, 3]]])
      expect((await getWorkout(workout.id)).exercises.map(item => item.exerciseId)).toEqual([curls.id])
      expect((await entriesOf('workoutExerciseDelete')).map(entry => entry.entityId)).toEqual([workoutExerciseOf(workout, benchPress).id])
      expect((await getPlan(ownPlan.id)).exercises).toHaveLength(ownPlan.exercises.length)
      // The only exercise stays
      expect(await cardMenuKeys(curls)).toEqual(['continue', 'notes', 'details', 'switch-mode', 'remove-last-set'])
    })

    it('removes an exercise by swiping its card to the left, not the only one', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')
      const swipe = (exercise) => {
        const card = query(`[data-test="workout-overview-item-${exercise.id}"]`)
        for (const [target, type, clientX] of [[card, 'pointerdown', 300], [window, 'pointermove', 100], [window, 'pointerup', 100]]) {
          const event = new MouseEvent(type, { clientX, button: 0, bubbles: true })
          Object.defineProperty(event, 'pointerId', { value: 1 })
          target.dispatchEvent(event)
        }
        return flushPromises()
      }

      await swipe(benchPress)
      expect(rowNames()).toEqual([curls.name])

      await swipe(curls)
      expect(rowNames()).toEqual([curls.name])
    })

    it('asks before an exercise with checked sets is removed and continues with the next open step', async () => {
      const workout = await startDayB(2)
      await mountPage(workout.id, 'overview')

      await selectMenu(curls, 'remove-exercise')

      expect(text('[data-test="workout-remove-dialog-title"]')).toBe(`${curls.name} entfernen?`)
      expect(text('[data-test="workout-remove-dialog-message"]')).toBe('2 begonnene Sätze gehen verloren. Dein Trainingsplan bleibt unverändert.')
      await click('[data-test="workout-remove-dialog-cancel"]')
      expect(rowNames()).toEqual([curls.name, benchPress.name])

      await selectMenu(curls, 'remove-exercise')
      await click('[data-test="workout-remove-dialog-confirm"]')

      expect(rowNames()).toEqual([benchPress.name])
      expect(text(`[data-test="workout-exercise-${benchPress.id}-current"]`)).toBe('Jetzt')
      expect(await storedStructure(workout)).toEqual([[benchPress.id, [1, 2, 3]]])
    })

    it('ends the rest of a removed exercise', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview')
      await click(`[data-test="workout-set-${workout.sets[0].id}-toggle"]`)
      expect(restState.value).toMatchObject({ setId: workout.sets[0].id })

      await selectMenu(curls, 'remove-exercise')
      expect(text('[data-test="workout-remove-dialog-message"]')).toBe('Ein begonnener Satz geht verloren. Dein Trainingsplan bleibt unverändert.')
      await click('[data-test="workout-remove-dialog-confirm"]')

      expect(restState.value).toBe(null)
    })

    // The transition stub removes the closed toast at once instead of after its leave transition
    const withoutTransition = { stubs: { transition: true } }

    it('does not undo an added exercise after another exercise was removed', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview', withoutTransition)
      await click('[data-test="workout-add-exercise"]')
      await click(`[data-test="exercise-picker-row-${legExtension.id}"]`)
      expect(query('[data-test="ui-toast-action"]')).not.toBe(null)

      await selectMenu(curls, 'remove-exercise')

      expect(query('[data-test="ui-toast"]')).toBe(null)
      expect(rowNames()).toEqual([benchPress.name, legExtension.name])
      expect(await storedStructure(workout)).toEqual([[benchPress.id, [1, 2, 3]], [legExtension.id, [1, 2, 3]]])
    })

    it('hides the undo of an added exercise once its removal is asked for', async () => {
      const workout = await startDayB()
      await mountPage(workout.id, 'overview', withoutTransition)
      await click('[data-test="workout-add-exercise"]')
      await click(`[data-test="exercise-picker-row-${legExtension.id}"]`)
      await click(`[data-test="workout-set-${(await getWorkout(workout.id)).sets.at(-1).id}-toggle"]`)

      await selectMenu(legExtension, 'remove-exercise')

      expect(text('[data-test="workout-remove-dialog-title"]')).toBe(`${legExtension.name} entfernen?`)
      expect(query('[data-test="ui-toast"]')).toBe(null)

      await click('[data-test="workout-remove-dialog-confirm"]')

      expect(rowNames()).toEqual([curls.name, benchPress.name])
    })

    it('keeps the structure of a workout started before workout exercises were stored', async () => {
      const workout = await startDayB()
      await runStatement('DELETE FROM workoutExercises WHERE workoutId = ?', [workout.id])
      await mountPage(workout.id, 'overview')

      expect(query('[data-test="workout-add-exercise"]')).toBe(null)
      expect(query(`[data-test="workout-exercise-${curls.id}-add-set"]`)).toBe(null)
      expect(query(`[data-test="workout-exercise-${curls.id}-continue"]`)).not.toBe(null)
      expect(await cardMenuKeys(curls)).toEqual(['continue', 'notes', 'details'])
      expect(query(`[data-test="workout-exercise-${curls.id}-warmup"]`)).toBe(null)

      await press(benchPress, 'ArrowUp')

      expect(rowNames()).toEqual([curls.name, benchPress.name])
      expect(await payloadsOf('workoutOrderPatch')).toEqual([])
    })
  })
})
