import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useUiToast } from '@schwarzentracker/ui-kit'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import '../../src/session/currentUser.js'
import { runStatement } from '../../src/offline/database.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getPlan, patchPlanExercise } from '../../src/plans/planStore.js'
import { clearRest, restState } from '../../src/workouts/restTimer.js'
import { getWorkout, reorderWorkoutExercises, toggleSetSide } from '../../src/workouts/workoutStore.js'
import {
  click, menuKeys, mountPage, pressed, query, selectMenu, startDayB, startTime, stepBack, storedStructure, text
} from '../setup/workoutPage.js'

const [, ownPlan] = planSnapshot
// Bench press allows only both sides together, curls allow both modes
const [benchPress, curls] = exerciseSnapshot

const check = '[data-test="workout-guided-check"]'
const uncheck = '[data-test="workout-guided-uncheck"]'
const labelOf = selector => query(selector).getAttribute('aria-label')
const heading = () => text('[data-test="workout-step-heading"]')
const next = () => text('[data-test="workout-step-next"]')
const dotClasses = index => query(`[data-test="workout-step-dots-dot-${index}"]`).className
const isActive = side => query(`[data-test="workout-step-${side}"]`).classList.contains('workout-step-sides__row--active')
const toggleOf = (set, side) => `[data-test="workout-set-${set.id}-${side}-toggle"]`
const storedSet = async (workout, index) => (await getWorkout(workout.id)).sets[index]
const menuOfCurls = `workout-exercise-${curls.id}-menu`

// Day B with unilateral curls (three sets), then bilateral bench press
async function startUnilateral () {
  const plan = await getPlan(ownPlan.id)
  await patchPlanExercise(plan.exercises.find(planExercise => planExercise.exerciseId === curls.id), { unilateral: true })
  return startDayB()
}

// Curls with set 1 done, so the guided view opens on set 2 while a rest may run
async function startOnSecondSet () {
  const workout = await startUnilateral()
  await toggleSetSide(workout.sets[0], 'left')
  await toggleSetSide(workout.sets[0], 'right')
  return workout
}

const pick = async (selector, value) => {
  await click(selector)
  await click('[data-test="workout-picker-display"]')
  const input = query('[data-test="workout-picker-input"]')
  input.value = value
  input.dispatchEvent(new Event('input'))
  input.dispatchEvent(new Event('blur'))
  await flushPromises()
  const title = text('[data-test="workout-picker-title"]')
  await click('[data-test="workout-picker-done"]')
  return title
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

describe('WorkoutPage: unilateral sets', () => {
  describe('Guided view', () => {
    it('checks left, then right on one step and starts the rest only after the second side', async () => {
      const workout = await startOnSecondSet()
      await mountPage(workout.id)
      expect(heading()).toBe('Satz 2 von 3')
      expect(text('[data-test="workout-step-target"]')).toBe('Ziel 10–12 Wdh. je Seite')
      expect(text('[data-test="workout-step-muscles"]')).toContain('· einseitig')
      expect([isActive('left'), isActive('right')]).toEqual([true, false])
      expect(labelOf(check)).toBe('Satz abhaken · Links')
      expect(next()).toBe('Rechts, ohne Pause')

      await click(check)

      expect(heading()).toBe('Satz 2 von 3')
      expect(restState.value).toBe(null)
      expect([isActive('left'), isActive('right')]).toEqual([false, true])
      expect(labelOf('[data-test="workout-step-left-uncheck"]')).toBe('Haken entfernen · Links')
      expect(labelOf(check)).toBe('Satz abhaken · Rechts')
      expect(next()).toBe('Pause 1:30, dann Satz 3')
      expect(dotClasses(1)).toContain('ui-step-dots__dot--half')
      expect(labelOf('[data-test="workout-step-dots"]')).toBe('Satz 2 von 3 · ein Satz zur Hälfte')
      expect(text('[data-test="workout-guided-sets"]')).toBe('1 von 6 Sätzen')

      await click(check)

      expect(heading()).toBe('Satz 3 von 3')
      expect(text('[data-test="workout-guided-sets"]')).toBe('2 von 6 Sätzen')
      expect(restState.value).toMatchObject({ setId: workout.sets[1].id, totalSeconds: 90, next: { setNumber: 3 } })
      expect(await storedSet(workout, 1)).toMatchObject({
        leftCompletedAt: startTime.toISOString(), rightCompletedAt: startTime.toISOString(), completedAt: startTime.toISOString()
      })
    })

    it('starts with the right side after a tap on it', async () => {
      const workout = await startOnSecondSet()
      await mountPage(workout.id)

      await click('[data-test="workout-step-right-choose"]')

      expect([pressed('[data-test="workout-step-left-choose"]'), pressed('[data-test="workout-step-right-choose"]')]).toEqual(['false', 'true'])
      expect(next()).toBe('Links, ohne Pause')

      await click(check)

      expect(await storedSet(workout, 1)).toMatchObject({ leftCompletedAt: null, rightCompletedAt: startTime.toISOString(), completedAt: null })
      expect(isActive('left')).toBe(true)
      expect(labelOf(check)).toBe('Satz abhaken · Links')
    })

    it('ends a running rest with the first side', async () => {
      const workout = await startOnSecondSet()
      await mountPage(workout.id)
      await click(check)
      await click(check)
      expect(restState.value).not.toBe(null)

      await click(check)

      expect(heading()).toBe('Satz 3 von 3')
      expect(restState.value).toBe(null)
    })

    it('takes back the side checked last with the main action and any done side with its check', async () => {
      const workout = await startUnilateral()
      await toggleSetSide(workout.sets[0], 'right')
      vi.setSystemTime(startTime.getTime() + 1000)
      await toggleSetSide(workout.sets[0], 'left')
      await mountPage(workout.id)
      await stepBack()
      expect(heading()).toBe('Satz 1 von 3')
      expect([isActive('left'), isActive('right')]).toEqual([false, false])
      expect(labelOf(uncheck)).toBe('Haken entfernen · Links')

      await click(uncheck)

      expect(await storedSet(workout, 0)).toMatchObject({ leftCompletedAt: null, rightCompletedAt: startTime.toISOString(), completedAt: null })
      expect(isActive('left')).toBe(true)

      await click('[data-test="workout-step-right-uncheck"]')

      expect(await storedSet(workout, 0)).toMatchObject({ leftCompletedAt: null, rightCompletedAt: null, completedAt: null })
      expect(heading()).toBe('Satz 1 von 3')
    })

    it('opens on the set with one side done after a restart, the other side active', async () => {
      const workout = await startUnilateral()
      await toggleSetSide(workout.sets[1], 'left')
      await mountPage(workout.id)

      expect(heading()).toBe('Satz 2 von 3')
      expect(isActive('right')).toBe(true)
      expect(labelOf(check)).toBe('Satz abhaken · Rechts')
    })

    it('opens on the first open step when the exercise with the half done set was moved behind another one', async () => {
      const workout = await startUnilateral()
      await toggleSetSide(workout.sets[0], 'left')
      await reorderWorkoutExercises(workout, [benchPress, curls].map(({ id }) => workout.exercises.find(item => item.exerciseId === id).id))
      await mountPage(workout.id)

      expect(text('[data-test="workout-step-title"]')).toBe(benchPress.name)
      expect(heading()).toBe('Aufwärmen')
    })

    it('saves the values per side, the open right weight follows the left one while both are equal', async () => {
      const workout = await startOnSecondSet()
      await mountPage(workout.id)

      expect(await pick('[data-test="workout-step-left-weight"]', '16')).toBe('Gewicht · Satz 2 · Links')

      expect(await storedSet(workout, 1)).toMatchObject({ weight: 16, rightWeight: 16 })
      expect(query('[data-test="workout-step-left-weight"]').classList).not.toContain('ui-value-button--prefilled')
      expect(query('[data-test="workout-step-right-weight"]').classList).toContain('ui-value-button--prefilled')

      expect(await pick('[data-test="workout-step-right-weight"]', '14')).toBe('Gewicht · Satz 2 · Rechts')
      expect(await pick('[data-test="workout-step-right-reps"]', '6')).toBe('Wiederholungen · Satz 2 · Rechts')
      await pick('[data-test="workout-step-left-weight"]', '18')

      expect(await storedSet(workout, 1)).toMatchObject({ weight: 18, reps: 12, rightWeight: 14, rightReps: 6 })
      expect(labelOf('[data-test="workout-step-right-reps"]')).toBe('Wiederholungen · Rechts 6 Wdh.')
      // Editing does not change the active side
      expect(isActive('left')).toBe(true)
    })

    it('asks before a set with one side done is removed', async () => {
      const workout = await startOnSecondSet()
      await mountPage(workout.id)
      await click(check)

      await selectMenu('workout-step-menu', 'remove-set')

      expect(text('[data-test="workout-remove-dialog-title"]')).toBe('Satz 2 entfernen?')
      await click('[data-test="workout-remove-dialog-confirm"]')
      expect(await storedStructure(workout)).toEqual([[curls.id, [1, 2]], [benchPress.id, [1, 2, 3]]])
    })

    it('asks for the feedback after the second side of the last set', async () => {
      const workout = await startOnSecondSet()
      await toggleSetSide(workout.sets[1], 'left')
      await toggleSetSide(workout.sets[1], 'right')
      await mountPage(workout.id)

      await click(check)
      expect(query('[data-test="workout-feedback"]')).toBe(null)
      expect(next()).toBe(`Pause 1:30, dann ${benchPress.name}`)

      await click(check)
      expect(text('[data-test="workout-feedback-title"]')).toContain(curls.name)
    })
  })

  describe('Overview', () => {
    it('shows two rows per set with own values and checks, the rest starts after the second one', async () => {
      const workout = await startUnilateral()
      const [first] = workout.sets
      await mountPage(workout.id, 'overview')
      expect(text(`[data-test="workout-exercise-${curls.id}-mode"]`)).toBe('Einseitig · 0/3 Sätze')
      expect(query(`[data-test="workout-exercise-${benchPress.id}-mode"]`)).toBe(null)
      expect(text(`[data-test="workout-sets-${curls.id}-target"]`)).toBe('Ziel 10–12 Wdh. je Seite')
      expect(text(`[data-test="workout-set-${first.id}-left-number"]`)).toBe('Satz 1')
      expect(query(`[data-test="workout-set-${first.id}-right-number"]`)).toBe(null)
      expect(['left', 'right'].map(side => text(`[data-test="workout-set-${first.id}-${side}-side"]`))).toEqual(['L', 'R'])
      expect(labelOf(toggleOf(first, 'right'))).toBe('Satz abhaken · Rechts')

      await click(toggleOf(first, 'right'))

      expect([pressed(toggleOf(first, 'left')), pressed(toggleOf(first, 'right'))]).toEqual(['false', 'true'])
      expect(restState.value).toBe(null)
      expect(labelOf(`[data-test="workout-exercise-${curls.id}-dots"]`)).toBe('0/3 Sätze · ein Satz zur Hälfte')
      // The warm-up is over once a side is done
      expect(query(`[data-test="workout-exercise-${curls.id}-warmup"]`)).toBe(null)

      await click(toggleOf(first, 'left'))

      expect(text(`[data-test="workout-exercise-${curls.id}-mode"]`)).toBe('Einseitig · 1/3 Sätze')
      expect(restState.value).toMatchObject({ setId: first.id })
      expect(query('[data-test="ui-timer-bar-skip"]')).not.toBe(null)

      await click(toggleOf(first, 'right'))

      expect(await storedSet(workout, 0)).toMatchObject({ rightCompletedAt: null, completedAt: null })
      expect(text(`[data-test="workout-exercise-${curls.id}-mode"]`)).toBe('Einseitig · 0/3 Sätze')
    })

    it('ends the rest when a side of its set is taken back, not for a side of another set', async () => {
      const workout = await startOnSecondSet()
      const [first, second] = workout.sets
      await mountPage(workout.id, 'overview')
      await click(toggleOf(second, 'left'))
      await click(toggleOf(second, 'right'))

      await click(toggleOf(first, 'right'))
      expect(restState.value).toMatchObject({ setId: second.id })

      await click(toggleOf(second, 'right'))
      expect(restState.value).toBe(null)
    })

    it('saves the reps of the right side', async () => {
      const workout = await startUnilateral()
      await mountPage(workout.id, 'overview')

      expect(await pick(`[data-test="workout-set-${workout.sets[0].id}-right-reps"]`, '6')).toBe('Wiederholungen · Satz 1 · Rechts')

      expect(await storedSet(workout, 0)).toMatchObject({ reps: 12, rightReps: 6 })
      expect(text(`[data-test="workout-set-${workout.sets[0].id}-right-reps"]`)).toBe('6Wdh.')
    })

    it('asks before an exercise with one side done is removed', async () => {
      const workout = await startUnilateral()
      await toggleSetSide(workout.sets[0], 'left')
      await mountPage(workout.id, 'overview')

      await selectMenu(menuOfCurls, 'remove-exercise')

      expect(text('[data-test="workout-remove-dialog-title"]')).toBe(`${curls.name} entfernen?`)
    })
  })

  describe('Switch of the mode', () => {
    it('switches the sets that are not started in the guided view and leaves the started one', async () => {
      const workout = await startUnilateral()
      await toggleSetSide(workout.sets[0], 'left')
      await mountPage(workout.id)
      await click('[data-test="workout-step-menu-trigger"]')
      expect(text('[data-test="workout-step-menu-item-switch-mode"]')).toContain('Beidseitig trainieren')

      await click('[data-test="workout-step-menu-item-switch-mode"]')

      expect((await getWorkout(workout.id)).sets.slice(0, 3).map(set => set.unilateral)).toEqual([true, false, false])
      expect(text('[data-test="ui-toast-message"]')).toBe(`${curls.name}: Offene Sätze sind jetzt beidseitig`)
      expect(query('[data-test="workout-step-sides"]')).not.toBe(null)

      await click(check)

      expect(heading()).toBe('Satz 2 von 3')
      expect(query('[data-test="workout-step-sides"]')).toBe(null)
      expect(labelOf(check)).toBe('Satz abhaken')
    })

    it('switches a bilateral exercise in the overview, its values are suggestions again', async () => {
      const workout = await startDayB()
      const [first] = workout.sets
      await mountPage(workout.id, 'overview')
      await pick(`[data-test="workout-set-${first.id}-weight"]`, '20')
      expect(query(`[data-test="workout-set-${first.id}-weight"]`).classList).not.toContain('ui-value-button--prefilled')
      expect(text(`[data-test="workout-exercise-${curls.id}-mode"]`)).toBe('Beidseitig · 0/3 Sätze')

      await selectMenu(menuOfCurls, 'switch-mode')

      expect(await storedSet(workout, 0)).toMatchObject({ unilateral: true, weight: 20, rightWeight: 20 })
      expect(query(`[data-test="workout-set-${first.id}-left-weight"]`).classList).toContain('ui-value-button--prefilled')
      expect(text(`[data-test="workout-exercise-${curls.id}-mode"]`)).toBe('Einseitig · 0/3 Sätze')
    })

    it('is not offered for an exercise with one mode, without a set to switch and for an old workout', async () => {
      const workout = await startUnilateral()
      for (const set of workout.sets.slice(0, 3)) {
        await toggleSetSide(set, 'left')
      }
      const router = await mountPage(workout.id, 'overview')
      expect(await menuKeys(menuOfCurls)).not.toContain('switch-mode')
      await click(`[data-test="workout-exercise-${benchPress.id}"]`)
      expect(await menuKeys(`workout-exercise-${benchPress.id}-menu`)).not.toContain('switch-mode')
      await router.push('/training')
      await flushPromises()

      await toggleSetSide(workout.sets[2], 'left')
      await runStatement('DELETE FROM workoutExercises WHERE workoutId = ?', [workout.id])
      await router.push(`/training/workouts/${workout.id}`)
      await flushPromises()

      expect(query('[data-test="workout-step-sides"]')).not.toBe(null)
      expect(query('[data-test="workout-step-menu-trigger"]')).toBe(null)
    })
  })
})
