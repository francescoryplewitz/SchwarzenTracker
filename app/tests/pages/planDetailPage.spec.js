import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { useUiToast } from '@schwarzentracker/ui-kit'
import planSnapshot from '../fixtures/planSnapshot.json'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import AppRoot from '../../src/appRoot.vue'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getPlan } from '../../src/plans/planStore.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

const [systemPlan, ownPlan] = planSnapshot
const [benchPress, curls, legExtension] = exerciseSnapshot
const [firstBench, ownCurls, secondBench] = ownPlan.exercises

// Mounted in the app frame, so the sort mode can hide the nav pill and the toast shows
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
const exerciseLabels = wrapper => wrapper.findAll('[data-test^="plan-exercise-row-"][data-test$="-label"]').map(label => label.text())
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

const pressOnHandle = async (id, key) => {
  query(`[data-test="plan-order-handle-${id}"]`).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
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
    it('shows the plan read-only with muscle card, general values and exercises', async () => {
      const { wrapper } = await mountPage(`/plans/${systemPlan.id}`)

      expect(title(wrapper)).toBe('Push')
      expect(subtitle(wrapper)).toBe('2 Übungen · ca. 12 min')
      expect(text('[data-test="plan-kind"]')).toBe('System-Plan')
      expect(query('[data-test="plan-field-name"]')).toBe(null)
      expect(text('[data-test="plan-field-description-description"]')).toBe('Push-Plan nach Vorgabe.')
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

    it('opens an exercise of the plan read-only', async () => {
      const { router } = await mountPage(`/plans/${systemPlan.id}`)

      await click(`[data-test="plan-exercise-row-${systemPlan.exercises[0].id}"]`)

      expect(router.currentRoute.value.path).toBe(`/plans/${systemPlan.id}/exercises/${systemPlan.exercises[0].id}`)
      expect(query('[data-test="plan-exercise-remove"]')).toBe(null)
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
    it('shows the own plan with editable general values and exercises', async () => {
      const { wrapper } = await mountPage(`/plans/${ownPlan.id}`)

      expect(subtitle(wrapper)).toBe('3 Übungen · ca. 24 min')
      expect(text('[data-test="plan-kind"]')).toBe('Eigener Plan')
      expect(text('[data-test="plan-field-name-value"]')).toBe(ownPlan.name)
      expect(exerciseLabels(wrapper)).toEqual([benchPress.name, curls.name, benchPress.name])
      expect(query('[data-test="plan-menu-trigger"]')).not.toBe(null)
    })

    it('shows a new name as title', async () => {
      const { wrapper } = await mountPage(`/plans/${ownPlan.id}`)

      await click('[data-test="plan-field-name"]')
      await type('[data-test="plan-field-name-input"]', 'Oberkörper')
      query('[data-test="plan-field-name-input"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      await flushPromises()

      expect(title(wrapper)).toBe('Oberkörper')
    })

    it('adds an exercise from the picker and opens it', async () => {
      const { router } = await mountPage(`/plans/${ownPlan.id}`)

      await click('[data-test="plan-exercise-add"]')
      await click(`[data-test="plan-picker-row-${legExtension.id}"]`)

      const [entry] = await listEntries()
      expect(entry).toMatchObject({ kind: 'planExerciseCreate', parentId: ownPlan.id, payload: { exerciseId: legExtension.id, sortOrder: 3 } })
      expect(entry.payload.planId).toBe(undefined)
      expect(router.currentRoute.value.path).toBe(`/plans/${ownPlan.id}/exercises/${entry.entityId}`)
      expect(text('[data-test="ui-app-page-header-title"]')).toBe(legExtension.name)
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

  describe('Sort mode', () => {
    const openSortMode = async () => {
      const mounted = await mountPage(`/plans/${ownPlan.id}`)
      await selectMenu(mounted.wrapper, 'sort')
      return mounted
    }

    it('shows only the sortable exercises with "Fertig" and without the nav pill', async () => {
      const { wrapper, router } = await openSortMode()

      expect(router.currentRoute.value.path).toBe(`/plans/${ownPlan.id}/order`)
      expect(title(wrapper)).toBe('Reihenfolge')
      expect(subtitle(wrapper)).toBe('Oberkörper A/B')
      expect(text('[data-test="plan-order-caption"]')).toBe('3 Übungen')
      expect(query('[data-test="plan-muscles"]')).toBe(null)
      expect(query('[data-test="plan-general"]')).toBe(null)
      expect(query('[data-test="plan-back"]')).toBe(null)
      expect(query('[data-test="app-menu-button"]')).toBe(null)
      expect(query('[data-test="ui-nav-pill-plans"]')).toBe(null)
      expect(text(`[data-test="plan-order-row-${firstBench.id}-number"]`)).toBe('1')
    })

    it('saves every drop and offers to undo it', async () => {
      await openSortMode()

      await pressOnHandle(firstBench.id, 'ArrowDown')

      expect((await getPlan(ownPlan.id)).exercises.map(({ id }) => id)).toEqual([ownCurls.id, firstBench.id, secondBench.id])
      expect(text(`[data-test="plan-order-row-${firstBench.id}-number"]`)).toBe('2')
      expect(text('[data-test="ui-toast-message"]')).toBe('Schrägbankdrücken (Langhantel) auf Platz 2')
      expect(await outboxEntries()).toEqual([{
        kind: 'planOrderPatch', entityId: ownPlan.id, payload: { ids: [ownCurls.id, firstBench.id, secondBench.id] }
      }])

      await click('[data-test="ui-toast-action"]')

      expect((await getPlan(ownPlan.id)).exercises.map(({ id }) => id)).toEqual([firstBench.id, ownCurls.id, secondBench.id])
      expect(text(`[data-test="plan-order-row-${firstBench.id}-number"]`)).toBe('1')
      expect(await outboxEntries()).toEqual([{
        kind: 'planOrderPatch', entityId: ownPlan.id, payload: { ids: [firstBench.id, ownCurls.id, secondBench.id] }
      }])
    })

    it('closes the undo toast when the sort mode ends', async () => {
      // The transition stub removes the closed toast at once instead of after its leave transition
      const { wrapper } = await mountPage(`/plans/${ownPlan.id}`, { stubs: { transition: true } })
      await selectMenu(wrapper, 'sort')
      await pressOnHandle(firstBench.id, 'ArrowDown')
      expect(query('[data-test="ui-toast"]')).not.toBe(null)

      await click('[data-test="plan-order-done"]')

      expect(query('[data-test="ui-toast"]')).toBe(null)
    })

    it('shows the normal detail on the sort route of a system plan', async () => {
      const { wrapper } = await mountPage(`/plans/${systemPlan.id}/order`)

      expect(title(wrapper)).toBe('Push')
      expect(query('[data-test="plan-order"]')).toBe(null)
      expect(query('[data-test="plan-order-done"]')).toBe(null)
      expect(query('[data-test="plan-copy"]')).not.toBe(null)
    })

    it('returns to the plan with "Fertig" in the new order', async () => {
      const { wrapper, router } = await openSortMode()
      await pressOnHandle(secondBench.id, 'ArrowUp')

      await click('[data-test="plan-order-done"]')

      expect(router.currentRoute.value.path).toBe(`/plans/${ownPlan.id}`)
      expect(title(wrapper)).toBe('Oberkörper A/B')
      expect(query('[data-test="ui-nav-pill-plans"]')).not.toBe(null)
      expect(exerciseLabels(wrapper)).toEqual([benchPress.name, benchPress.name, curls.name])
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
