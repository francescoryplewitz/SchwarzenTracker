import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { useUiToast } from '@schwarzentracker/ui-kit'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import AppRoot from '../../src/appRoot.vue'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import * as database from '../../src/offline/database.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getPlan } from '../../src/plans/planStore.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'
import '../setup/signedIn.js'

const [systemPlan, ownPlan, emptyPlan] = planSnapshot
const [benchPress, curls, legExtension] = exerciseSnapshot
const [firstBench, ownCurls, secondBench] = ownPlan.exercises

// Mounted in the app frame, so the page has its bar and the toast shows
const mountPage = async (path, global = {}) => {
  const router = createAppRouter(createMemoryHistory())
  router.push(path)
  await router.isReady()
  const { wrapper } = mountWithQuasar(AppRoot, { router, attachTo: document.body, global })
  await flushPromises()
  return { wrapper, router }
}

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const title = wrapper => wrapper.find('[data-test="ui-app-page-header-title"]').text()
const subtitle = wrapper => wrapper.find('[data-test="ui-app-page-header-subtitle"]').text()
const exerciseLabels = wrapper => wrapper.findAll('[data-test^="plan-exercise-"][data-test$="-label"]').map(label => label.text())
const outboxEntries = async () => (await listEntries()).map(({ kind, entityId, payload }) => ({ kind, entityId, payload }))

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const selectMenu = async (wrapper, key) => {
  await wrapper.find('[data-test="plan-menu-trigger"]').trigger('click')
  await flushPromises()
  await click(`[data-test="plan-menu-item-${key}"]`)
}

const type = async (selector, value) => {
  const input = query(selector)
  input.value = value
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

const exerciseIds = async () => (await getPlan(ownPlan.id)).exercises.map(({ id }) => id)
const card = id => `[data-test="plan-exercise-${id}"]`

const selectCardMenu = async (id, key) => {
  await click(`[data-test="plan-exercise-${id}-menu-trigger"]`)
  await click(`[data-test="plan-exercise-${id}-menu-item-${key}"]`)
}

// jsdom has no PointerEvent: a MouseEvent with a pointerId stands in
const pointer = (target, type, clientX) => {
  const event = new MouseEvent(type, { clientX, bubbles: true })
  event.pointerId = 1
  target.dispatchEvent(event)
}

const swipeLeft = async (selector, distance) => {
  pointer(query(selector), 'pointerdown', 300)
  pointer(window, 'pointermove', 300 - distance)
  pointer(window, 'pointerup', 300 - distance)
  await flushPromises()
}

const pressOnHandle = async (id, key) => {
  query(`[data-test="plan-exercises-handle-${id}"]`).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await flushPromises()
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  useUiToast().hide()
  await stopSync()
})

describe('PlanDetailPage', () => {
  describe('System plan', () => {
    it('shows the plan read-only with muscle card and exercises', async () => {
      const { wrapper } = await mountPage(`/plans/${systemPlan.id}`)

      expect(title(wrapper)).toBe('Push')
      expect(subtitle(wrapper)).toBe('2 Übungen')
      expect(query('[data-test="plan-kind"]')).toBe(null)
      expect(exerciseLabels(wrapper)).toEqual([benchPress.name, legExtension.name])
      expect(query('[data-test="plan-exercise-add"]')).toBe(null)
      expect(query('[data-test="plan-copy"]')).not.toBe(null)
      expect(query('[data-test="plan-menu-trigger"]')).toBe(null)
    })

    it('copies the plan and opens the own copy', async () => {
      const { wrapper, router } = await mountPage(`/plans/${systemPlan.id}`)

      await wrapper.find('[data-test="plan-copy"]').trigger('click')
      await flushPromises()

      const [entry] = await outboxEntries()
      expect(entry).toMatchObject({ kind: 'planCreate', payload: { name: 'Push (Kopie)', description: 'Push-Plan nach Vorgabe.' } })
      expect(entry.payload.exercises).toHaveLength(2)
      expect(router.currentRoute.value.path).toBe(`/plans/${entry.entityId}`)
      expect(title(wrapper)).toBe('Push (Kopie)')
      expect(text('[data-test="plan-kind"]')).toBe('Eigener Plan')
    })

    it('opens the card read-only with "Übung ansehen" as the only action', async () => {
      const { router } = await mountPage(`/plans/${systemPlan.id}`)
      const [{ id }] = systemPlan.exercises

      await click(card(id))

      expect(query('[data-test="plan-exercise-sets-plus"]')).toBe(null)
      expect(query('[data-test^="plan-exercises-handle-"]')).toBe(null)
      await click(`[data-test="plan-exercise-${id}-menu-trigger"]`)
      expect(document.querySelectorAll(`[data-test^="plan-exercise-${id}-menu-item-"]`)).toHaveLength(1)
      await click(`[data-test="plan-exercise-${id}-menu-item-view"]`)
      expect(router.currentRoute.value.path).toBe(`/exercises/${benchPress.id}`)
    })

    it('ignores a swipe', async () => {
      await mountPage(`/plans/${systemPlan.id}`)

      await swipeLeft(card(systemPlan.exercises[0].id), 200)

      expect(query('[data-test="ui-confirm-dialog-message"]')).toBe(null)
    })

    it('removes the favorite', async () => {
      const { wrapper } = await mountPage(`/plans/${systemPlan.id}`)

      await wrapper.find('[data-test="plan-favorite"]').trigger('click')
      await flushPromises()

      expect((await getPlan(systemPlan.id)).isFavorite).toBe(false)
      expect(wrapper.find('[data-test="plan-favorite"]').attributes('aria-label')).toBe('Als Favorit markieren')
      expect(await outboxEntries()).toEqual([{ kind: 'planFavoritePatch', entityId: systemPlan.id, payload: { isFavorite: false } }])
    })
  })

  describe('Own plan', () => {
    it('shows the own plan with its exercises and menu', async () => {
      const { wrapper } = await mountPage(`/plans/${ownPlan.id}`)

      expect(subtitle(wrapper)).toBe('3 Übungen')
      expect(text('[data-test="plan-kind"]')).toBe('Eigener Plan')
      expect(title(wrapper)).toBe(ownPlan.name)
      expect(exerciseLabels(wrapper)).toEqual([benchPress.name, curls.name, benchPress.name])
      expect(query('[data-test="plan-menu-trigger"]')).not.toBe(null)
    })

    it('renames the plan through the menu and saves on Enter', async () => {
      const { wrapper } = await mountPage(`/plans/${ownPlan.id}`)

      await selectMenu(wrapper, 'rename')
      expect(query('[data-test="plan-name-input"]').value).toBe(ownPlan.name)
      await type('[data-test="plan-name-input"]', 'Oberkörper')
      query('[data-test="plan-name-input"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      await flushPromises()

      expect(title(wrapper)).toBe('Oberkörper')
      expect(await outboxEntries()).toEqual([{ kind: 'planPatch', entityId: ownPlan.id, payload: { name: 'Oberkörper' } }])
      await vi.waitFor(() => expect(query('[data-test="plan-name-sheet"]')).toBe(null))
    })

    it('saves the new name when the sheet is closed', async () => {
      const { wrapper } = await mountPage(`/plans/${ownPlan.id}`)

      await selectMenu(wrapper, 'rename')
      await type('[data-test="plan-name-input"]', 'Oberkörper')
      await click('[data-test="plan-name-sheet-close"]')

      expect(title(wrapper)).toBe('Oberkörper')
      expect(await outboxEntries()).toHaveLength(1)
    })

    it('keeps the sheet open with a message for an empty name', async () => {
      const { wrapper } = await mountPage(`/plans/${ownPlan.id}`)

      await selectMenu(wrapper, 'rename')
      await type('[data-test="plan-name-input"]', '')
      await click('[data-test="plan-name-sheet-close"]')

      expect(text('[data-test="plan-name-input-error"]')).toBe('Bitte gib einen Namen ein.')
      expect(query('[data-test="plan-name-sheet"]')).not.toBe(null)
      expect(await outboxEntries()).toEqual([])
    })

    it('has its own bar instead of the nav pill', async () => {
      await mountPage(`/plans/${ownPlan.id}`)

      expect(query('[data-test="ui-nav-pill"]')).toBe(null)
      expect(query('[data-test="ui-action-bar-start"] [data-test="plan-back"]')).not.toBe(null)
      expect(query('[data-test="ui-action-bar"] [data-test="plan-start-workout"]')).not.toBe(null)
    })

    it('adds an exercise from the picker, opens its card and brings it into view', async () => {
      Element.prototype.scrollIntoView = vi.fn()
      await mountPage(`/plans/${ownPlan.id}`)

      await click('[data-test="plan-exercise-add"]')
      await click(`[data-test="exercise-picker-row-${legExtension.id}"]`)

      const [entry] = await listEntries()
      expect(entry).toMatchObject({ kind: 'planExerciseCreate', parentId: ownPlan.id, payload: { exerciseId: legExtension.id, sortOrder: 3 } })
      expect(entry.payload.planId).toBe(undefined)
      expect(query(`[data-test="plan-exercises-expanded-${entry.entityId}"]`)).not.toBe(null)
      expect(query(card(entry.entityId)).getAttribute('aria-expanded')).toBe('true')
      // The page scrolls only after the leave transition of the picker
      await vi.waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1))
      delete Element.prototype.scrollIntoView
    })

    it('brings the new card into view when storing takes longer than closing the picker', async () => {
      Element.prototype.scrollIntoView = vi.fn()
      await mountPage(`/plans/${ownPlan.id}`)
      let store
      const stored = new Promise((resolve) => { store = resolve })
      const { runStatements } = database
      vi.spyOn(database, 'runStatements').mockImplementationOnce(async (statements) => {
        await stored
        return runStatements(statements)
      })

      await click('[data-test="plan-exercise-add"]')
      await click(`[data-test="exercise-picker-row-${legExtension.id}"]`)
      await vi.waitFor(() => expect(query('[data-test="exercise-picker-sheet"]')).toBe(null))
      expect(Element.prototype.scrollIntoView).not.toHaveBeenCalled()

      store()
      await vi.waitFor(() => expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(1))
      delete Element.prototype.scrollIntoView
    })

    it('saves an open note when the page is left', async () => {
      const { router } = await mountPage(`/plans/${ownPlan.id}`)
      await click(card(ownCurls.id))
      await click('[data-test="plan-exercise-note"]')
      await type('[data-test="plan-exercise-note-input"]', 'Langsam ablassen')

      await router.push('/plans')
      await flushPromises()

      expect(await outboxEntries()).toEqual([{ kind: 'planExercisePatch', entityId: ownCurls.id, payload: { notes: 'Langsam ablassen' } }])
    })

    it('offers to add an exercise to an empty plan', async () => {
      const { wrapper } = await mountPage(`/plans/${emptyPlan.id}`)

      expect(text('[data-test="plan-exercises-caption"]')).toBe('Übungen · keine Einträge')
      expect(exerciseLabels(wrapper)).toEqual([])
      expect(query('[data-test="plan-exercise-add"]')).not.toBe(null)
    })

    it('copies the plan through the menu', async () => {
      const { wrapper, router } = await mountPage(`/plans/${ownPlan.id}`)

      await selectMenu(wrapper, 'copy')

      const [entry] = await outboxEntries()
      expect(entry.payload.name).toBe('Oberkörper A/B (Kopie)')
      expect(router.currentRoute.value.path).toBe(`/plans/${entry.entityId}`)
    })

    it('deletes the plan after the confirmation and returns to the list', async () => {
      const { wrapper, router } = await mountPage(`/plans/${ownPlan.id}`)

      await selectMenu(wrapper, 'delete')
      expect(text('[data-test="ui-confirm-dialog-message"]')).toBe('„Oberkörper A/B“ wird gelöscht. Der Trainingsverlauf bleibt erhalten.')
      await click('[data-test="ui-confirm-dialog-confirm"]')

      expect(router.currentRoute.value.path).toBe('/plans')
      expect(await getPlan(ownPlan.id)).toBe(null)
      expect(await outboxEntries()).toEqual([{ kind: 'planDelete', entityId: ownPlan.id, payload: { name: 'Oberkörper A/B' } }])
    })

    it('keeps the plan when the deletion is cancelled', async () => {
      const { wrapper, router } = await mountPage(`/plans/${ownPlan.id}`)

      await selectMenu(wrapper, 'delete')
      await click('[data-test="ui-confirm-dialog-cancel"]')

      expect(router.currentRoute.value.path).toBe(`/plans/${ownPlan.id}`)
      expect(await outboxEntries()).toEqual([])
    })
  })

  describe('Cards', () => {
    it('shows number, targets, day and the note symbol', async () => {
      await mountPage(`/plans/${ownPlan.id}`)

      expect(text('[data-test="plan-exercises-caption"]')).toBe('Übungen · 3 Einträge')
      expect(text(`[data-test="plan-exercise-${firstBench.id}-number"]`)).toBe('1')
      expect(text(`[data-test="plan-exercise-${firstBench.id}-description"]`)).toBe('4 × 6–8 · 82,5 kg · 2:30 Pause')
      expect(text(`[data-test="plan-exercise-${ownCurls.id}-description"]`)).toBe('3 × 10–12 · 1:30 Pause')
      expect(text(`[data-test="plan-exercise-${firstBench.id}-day"]`)).toBe('Tag A')
      expect(query(`[data-test="plan-exercise-${firstBench.id}-note"]`).getAttribute('aria-label')).toBe('Mit Notiz')
      expect(query(`[data-test="plan-exercise-${ownCurls.id}-note"]`)).toBe(null)
    })

    it('names an exercise switched to one side at a time in its closed card', async () => {
      await mountPage(`/plans/${ownPlan.id}`)
      await click(card(ownCurls.id))
      await click('[data-test="plan-exercise-sides-UNILATERAL"]')
      await click(card(ownCurls.id))

      expect(text(`[data-test="plan-exercise-${ownCurls.id}-description"]`)).toBe('Einseitig · 3 × 10–12')
    })

    it('opens one card at a time, also for the same exercise twice', async () => {
      await mountPage(`/plans/${ownPlan.id}`)

      await click(card(firstBench.id))
      expect(text(`[data-test="plan-exercise-${firstBench.id}-description"]`)).toBe('Brust, Schultern, Trizeps')
      expect(document.querySelectorAll('.plan-overview-targets')).toHaveLength(1)

      await click(card(secondBench.id))
      expect(document.querySelectorAll('.plan-overview-targets')).toHaveLength(1)
      expect(query(`[data-test="plan-exercises-expanded-${secondBench.id}"]`)).not.toBe(null)

      await click(card(secondBench.id))
      expect(query('.plan-overview-targets')).toBe(null)
    })

    it('changes the training day through the menu', async () => {
      await mountPage(`/plans/${ownPlan.id}`)
      await click(card(firstBench.id))

      await selectCardMenu(firstBench.id, 'BOTH')

      expect(query(`[data-test="plan-exercise-${firstBench.id}-day"]`)).toBe(null)
      expect(await outboxEntries()).toEqual([{ kind: 'planExercisePatch', entityId: firstBench.id, payload: { dayType: 'BOTH' } }])
    })

    it('removes an exercise through the menu after the confirmation', async () => {
      const { wrapper } = await mountPage(`/plans/${ownPlan.id}`)
      await click(card(firstBench.id))

      await selectCardMenu(firstBench.id, 'remove')
      expect(text('[data-test="ui-confirm-dialog-message"]')).toBe(`„${benchPress.name}“ wird aus dem Plan entfernt.`)
      await click('[data-test="ui-confirm-dialog-confirm"]')

      expect(exerciseLabels(wrapper)).toEqual([curls.name, benchPress.name])
      expect(subtitle(wrapper)).toContain('2 Übungen')
      expect(await exerciseIds()).toEqual([ownCurls.id, secondBench.id])
      expect(await outboxEntries()).toEqual([{ kind: 'planExerciseDelete', entityId: firstBench.id, payload: { name: benchPress.name } }])
    })

    it('asks before a swiped exercise is removed and keeps it on cancel', async () => {
      await mountPage(`/plans/${ownPlan.id}`)

      await swipeLeft(card(ownCurls.id), 120)
      expect(text('[data-test="ui-confirm-dialog-message"]')).toBe(`„${curls.name}“ wird aus dem Plan entfernt.`)
      await click('[data-test="ui-confirm-dialog-cancel"]')

      expect(await exerciseIds()).toEqual([firstBench.id, ownCurls.id, secondBench.id])
      expect(await outboxEntries()).toEqual([])
    })

    it('changes no value when the finger swipes across its button', async () => {
      await mountPage(`/plans/${ownPlan.id}`)
      await click(card(firstBench.id))

      await swipeLeft('[data-test="plan-exercise-sets-plus"]', 40)
      await click('[data-test="plan-exercise-sets-plus"]')

      expect(await outboxEntries()).toEqual([])
      expect(query('[data-test="ui-confirm-dialog-message"]')).toBe(null)
    })
  })

  describe('Order', () => {
    it('saves every drop and offers to undo it', async () => {
      await mountPage(`/plans/${ownPlan.id}`)

      await pressOnHandle(firstBench.id, 'ArrowDown')

      expect(await exerciseIds()).toEqual([ownCurls.id, firstBench.id, secondBench.id])
      expect(text(`[data-test="plan-exercise-${firstBench.id}-number"]`)).toBe('2')
      expect(text('[data-test="ui-toast-message"]')).toBe('Schrägbankdrücken (Langhantel) auf Platz 2')

      await click('[data-test="ui-toast-action"]')

      expect(await exerciseIds()).toEqual([firstBench.id, ownCurls.id, secondBench.id])
      expect(await outboxEntries()).toEqual([{
        kind: 'planOrderPatch', entityId: ownPlan.id, payload: { ids: [firstBench.id, ownCurls.id, secondBench.id] }
      }])
    })

    // The transition stub removes the closed toast at once instead of after its leave transition
    it('ends the undo when an exercise is removed', async () => {
      await mountPage(`/plans/${ownPlan.id}`, { stubs: { transition: true } })
      await pressOnHandle(firstBench.id, 'ArrowDown')
      expect(query('[data-test="ui-toast"]')).not.toBe(null)

      await swipeLeft(card(ownCurls.id), 120)
      await click('[data-test="ui-confirm-dialog-confirm"]')

      expect(query('[data-test="ui-toast"]')).toBe(null)
    })

    it('ends the undo when the page is left', async () => {
      await mountPage(`/plans/${ownPlan.id}`, { stubs: { transition: true } })
      await pressOnHandle(firstBench.id, 'ArrowDown')

      await click('[data-test="plan-back"]')

      expect(query('[data-test="ui-toast"]')).toBe(null)
    })
  })

  describe('Missing plan', () => {
    it('shows a hint and leads back to the list', async () => {
      const { wrapper, router } = await mountPage('/plans/missing')

      expect(wrapper.find('[data-test="plan-missing"]').text()).toContain('Plan nicht gefunden')
      await wrapper.find('[data-test="plan-missing-back"]').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/plans')
    })

    it('opens the list with the back button of a deep link', async () => {
      const { wrapper, router } = await mountPage(`/plans/${ownPlan.id}`)

      await wrapper.find('[data-test="plan-back"]').trigger('click')
      await flushPromises()

      expect(router.currentRoute.value.path).toBe('/plans')
    })
  })

  describe('Start workout', () => {
    it('opens the start sheet with the plan preselected and starts the workout', async () => {
      const { wrapper, router } = await mountPage(`/plans/${ownPlan.id}`)

      await wrapper.find('[data-test="plan-start-workout"]').trigger('click')
      await flushPromises()

      expect(query(`[data-test="start-workout-plan-${ownPlan.id}"]`).getAttribute('aria-current')).toBe('true')
      expect(query('[data-test="start-workout-day-B"]').getAttribute('aria-pressed')).toBe('true')

      await click('[data-test="start-workout-submit"]')

      const [entry] = (await listEntries()).filter(item => item.kind === 'workoutCreate')
      expect(entry.payload).toMatchObject({ planId: ownPlan.id, dayType: 'B' })
      expect(router.currentRoute.value.path).toBe(`/training/workouts/${entry.entityId}`)
    })
  })
})
