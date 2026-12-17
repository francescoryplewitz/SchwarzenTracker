import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import planSnapshot from '../../fixtures/planSnapshot.json'
import exerciseSnapshot from '../../fixtures/exerciseSnapshot.json'
import PlanExerciseList from '../../../src/components/plans/planExerciseList.vue'
import { createAppRouter } from '../../../src/router.js'
import '../../../src/session/currentUser.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [systemPlan, ownPlan, emptyPlan] = planSnapshot
const [benchPress, curls] = exerciseSnapshot
const [firstBench, ownCurls] = ownPlan.exercises
const [systemBench] = systemPlan.exercises

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const labels = () => Array.from(document.querySelectorAll('[data-test^="plan-exercise-row-"][data-test$="-label"]')).map(label => label.textContent.trim())

const mountList = async (id) => {
  const router = createAppRouter(createMemoryHistory())
  router.push(`/plans/${id}`)
  await router.isReady()
  const { wrapper } = mountWithQuasar(PlanExerciseList, { router, props: { plan: await getPlan(id) }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanExerciseList', () => {
  describe('Own plan', () => {
    it('shows numbered exercises with targets, day badges and the note symbol', async () => {
      await mountList(ownPlan.id)

      expect(text('[data-test="plan-exercises-caption"]')).toBe('Übungen · 3 Einträge')
      expect(labels()).toEqual([benchPress.name, curls.name, benchPress.name])
      expect(text(`[data-test="plan-exercise-row-${firstBench.id}-number"]`)).toBe('1')
      expect(text(`[data-test="plan-exercise-row-${firstBench.id}-description"]`)).toBe('4 × 6–8 · 82,5 kg · 2:30 Pause')
      expect(text(`[data-test="plan-exercise-row-${ownCurls.id}-description"]`)).toBe('3 × 10–12 · 1:30 Pause')
      expect(text(`[data-test="plan-exercise-row-${firstBench.id}-day"]`)).toBe('Tag A')
      expect(query(`[data-test="plan-exercise-row-${firstBench.id}-note"]`).getAttribute('aria-label')).toBe('Mit Notiz')
      expect(query(`[data-test="plan-exercise-row-${ownCurls.id}-note"]`)).toBe(null)
      expect(query(`[data-test="plan-exercise-row-${firstBench.id}-chevron"]`)).not.toBe(null)
    })

    it('offers "Übung hinzufügen" as a button below the list and reports the tap', async () => {
      const wrapper = await mountList(ownPlan.id)

      expect(text('[data-test="plan-exercise-add"]')).toBe('Übung hinzufügen')
      expect(query('[data-test="plan-exercises"] [data-test="plan-exercise-add"]')).toBe(null)
      query('[data-test="plan-exercise-add"]').click()
      await flushPromises()

      expect(wrapper.emitted('add')).toHaveLength(1)
    })

    it('shows an empty plan with the add row only', async () => {
      await mountList(emptyPlan.id)

      expect(text('[data-test="plan-exercises-caption"]')).toBe('Übungen · keine Einträge')
      expect(labels()).toEqual([])
      expect(query('[data-test="plan-exercise-add"]')).not.toBe(null)
    })
  })

  describe('System plan', () => {
    it('shows the exercises without chevron, day badge for both days and add row', async () => {
      await mountList(systemPlan.id)

      expect(labels()).toHaveLength(2)
      expect(query(`[data-test="plan-exercise-row-${systemBench.id}-chevron"]`)).toBe(null)
      expect(query(`[data-test="plan-exercise-row-${systemBench.id}-day"]`)).toBe(null)
      expect(query('[data-test="plan-exercise-add"]')).toBe(null)
    })
  })
})
