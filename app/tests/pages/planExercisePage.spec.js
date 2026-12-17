import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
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
const [benchPress] = exerciseSnapshot
const [firstBench, ownCurls] = ownPlan.exercises
const [systemBench] = systemPlan.exercises

const mountPage = async (planId, planExerciseId) => {
  const router = createAppRouter(createMemoryHistory())
  router.push(`/plans/${planId}/exercises/${planExerciseId}`)
  await router.isReady()
  const { wrapper } = mountWithQuasar(AppRoot, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const patches = async () => (await listEntries())
  .filter(entry => entry.kind === 'planExercisePatch')
  .map(({ parentId, payload }) => ({ parentId, payload }))

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanExercisePage', () => {
  describe('Own plan', () => {
    it('shows the exercise with its plan, editable targets and the note', async () => {
      const { wrapper } = await mountPage(ownPlan.id, firstBench.id)

      expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe(benchPress.name)
      expect(wrapper.find('[data-test="ui-app-page-header-subtitle"]').text()).toBe('Oberkörper A/B · Brust · Schultern · Trizeps')
      expect(text('[data-test="plan-exercise-sets-description"]')).toBe('4')
      expect(query('[data-test="plan-exercise-sets-chevron"]')).not.toBe(null)
      expect(query('[data-test="plan-exercise-note"]').value).toBe('Schulterblätter zusammenziehen')
    })

    it('saves the note when the field loses the focus', async () => {
      await mountPage(ownPlan.id, ownCurls.id)

      const textarea = query('[data-test="plan-exercise-note"]')
      textarea.value = 'Ellbogen ruhig halten'
      textarea.dispatchEvent(new Event('input'))
      await flushPromises()
      // Quasar reports the blur from focusout after a timer tick
      textarea.focus()
      textarea.blur()
      await new Promise(resolve => setTimeout(resolve))
      await flushPromises()

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { notes: 'Ellbogen ruhig halten' } }])
    })

    it('opens the exercise', async () => {
      const { router } = await mountPage(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-view"]')

      expect(router.currentRoute.value.path).toBe(`/exercises/${benchPress.id}`)
    })

    it('removes the exercise after the confirmation and returns to the plan', async () => {
      const { router } = await mountPage(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-remove"]')
      expect(text('[data-test="ui-confirm-dialog-message"]')).toBe(`„${benchPress.name}“ wird aus dem Plan entfernt.`)
      await click('[data-test="ui-confirm-dialog-confirm"]')

      expect(router.currentRoute.value.path).toBe(`/plans/${ownPlan.id}`)
      expect((await getPlan(ownPlan.id)).exercises.map(({ id }) => id)).not.toContain(firstBench.id)
      expect((await listEntries()).map(({ kind, parentId, payload }) => ({ kind, parentId, payload }))).toEqual([
        { kind: 'planExerciseDelete', parentId: ownPlan.id, payload: { name: benchPress.name } }
      ])
      expect(query(`[data-test="plan-exercise-row-${firstBench.id}"]`)).toBe(null)
    })
  })

  describe('System plan', () => {
    it('shows the targets read-only without note field and remove', async () => {
      await mountPage(systemPlan.id, systemBench.id)

      expect(text('[data-test="plan-exercise-sets-description"]')).toBe('3')
      expect(query('[data-test="plan-exercise-sets-chevron"]')).toBe(null)
      expect(query('[data-test="plan-exercise-note"]')).toBe(null)
      expect(query('[data-test="plan-exercise-remove"]')).toBe(null)
      expect(query('[data-test="plan-exercise-view"]')).not.toBe(null)
    })
  })

  describe('Missing plan exercise', () => {
    it('shows a hint and leads to the plan', async () => {
      const { router } = await mountPage(ownPlan.id, 'missing')

      expect(text('[data-test="plan-exercise-missing"]')).toContain('Übung nicht gefunden')
      await click('[data-test="plan-exercise-missing-back"]')

      expect(router.currentRoute.value.path).toBe(`/plans/${ownPlan.id}`)
    })
  })
})
