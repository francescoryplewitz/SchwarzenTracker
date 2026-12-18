import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { HttpResponse, http } from 'msw'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import planSnapshot from '../../fixtures/planSnapshot.json'
import PlanExerciseTargets from '../../../src/components/plans/planExerciseTargets.vue'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [systemPlan, ownPlan] = planSnapshot
const [firstBench, ownCurls] = ownPlan.exercises
const [systemBench] = systemPlan.exercises

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()
const patches = async () => (await listEntries())
  .filter(entry => entry.kind === 'planExercisePatch')
  .map(({ parentId, payload }) => ({ parentId, payload }))

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const keydown = async (selector, key) => {
  query(selector).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }))
  await flushPromises()
}

const storedPlanExercise = async (planId, id) => (await getPlan(planId)).exercises.find(planExercise => planExercise.id === id)

const mountTargets = async (planId, id, editable = true) => {
  const planExercise = reactive(await storedPlanExercise(planId, id))
  mountWithQuasar(PlanExerciseTargets, { props: { planExercise, editable }, attachTo: document.body })
  await flushPromises()
  return planExercise
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanExerciseTargets', () => {
  describe('Values', () => {
    it('shows sets, repetitions, weight, rest and day', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      expect(text('[data-test="plan-exercise-sets-description"]')).toBe('4')
      expect(text('[data-test="plan-exercise-reps-description"]')).toBe('6–8')
      expect(text('[data-test="plan-exercise-weight-description"]')).toBe('82,5 kg')
      expect(text('[data-test="plan-exercise-rest-description"]')).toBe('2:30')
      expect(text('[data-test="plan-exercise-day-description"]')).toBe('Tag A')
      expect(query('[data-test="plan-exercise-sets-chevron"]')).not.toBe(null)
    })

    it('shows unset weight as "Kein Ziel" and unset rest with the rest that applies', async () => {
      await mountTargets(ownPlan.id, ownCurls.id)

      expect(text('[data-test="plan-exercise-weight-description"]')).toBe('Kein Ziel')
      expect(text('[data-test="plan-exercise-rest-description"]')).toBe('Standard · 1:30')
    })

    it('shows the values read-only without pickers when not editable', async () => {
      await mountTargets(systemPlan.id, systemBench.id, false)

      expect(text('[data-test="plan-exercise-sets-description"]')).toBe('3')
      expect(text('[data-test="plan-exercise-day-description"]')).toBe('Beide Tage')
      expect(query('[data-test="plan-exercise-sets-chevron"]')).toBe(null)
      expect(query('[data-test="plan-exercise-sets"]').tagName).not.toBe('BUTTON')
      expect(query('[data-test="plan-exercise-sets-picker-done"]')).toBe(null)
    })
  })

  describe('Pickers', () => {
    it('saves the sets on "Fertig" with the plan as parent', async () => {
      const planExercise = await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-sets"]')
      await keydown('[data-test="plan-exercise-sets-picker-wheel"]', 'ArrowDown')
      expect(await patches()).toEqual([])
      await click('[data-test="plan-exercise-sets-picker-done"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { sets: 5 } }])
      expect(planExercise.sets).toBe(5)
      expect(text('[data-test="plan-exercise-sets-description"]')).toBe('5')
    })

    it('saves both repetition values together from the range picker', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-reps"]')
      await keydown('[data-test="plan-exercise-reps-picker-max"]', 'ArrowDown')
      await keydown('[data-test="plan-exercise-reps-picker-max"]', 'ArrowDown')
      await click('[data-test="plan-exercise-reps-picker-done"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { minReps: 6, maxReps: 10 } }])
      expect(text('[data-test="plan-exercise-reps-description"]')).toBe('6–10')
      expect((await storedPlanExercise(ownPlan.id, firstBench.id))).toMatchObject({ minReps: 6, maxReps: 10 })
    })

    it('sends nothing when the range is unchanged', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-reps"]')
      await click('[data-test="plan-exercise-reps-picker-done"]')

      expect(await patches()).toEqual([])
    })

    it('clears weight and rest with "Kein Ziel" and "Standard"', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-weight"]')
      expect(text('[data-test="plan-exercise-weight-picker-empty"]')).toBe('Kein Ziel')
      await click('[data-test="plan-exercise-weight-picker-empty"]')
      await click('[data-test="plan-exercise-rest"]')
      await click('[data-test="plan-exercise-rest-picker-empty"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { targetWeight: null, restSeconds: null } }])
      expect(text('[data-test="plan-exercise-weight-description"]')).toBe('Kein Ziel')
      expect(text('[data-test="plan-exercise-rest-description"]')).toBe('Standard · 3:00')
    })

    it('starts an unset rest at the rest that applies and saves nothing without a change', async () => {
      await mountTargets(ownPlan.id, ownCurls.id)

      await click('[data-test="plan-exercise-rest"]')
      expect(text('[data-test="plan-exercise-rest-picker-display"]')).toBe('1:30min')
      await click('[data-test="plan-exercise-rest-picker-done"]')
      expect(await patches()).toEqual([])

      await click('[data-test="plan-exercise-rest"]')
      await keydown('[data-test="plan-exercise-rest-picker-wheel"]', 'ArrowDown')
      await click('[data-test="plan-exercise-rest-picker-done"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { restSeconds: 105 } }])
      expect(text('[data-test="plan-exercise-rest-description"]')).toBe('1:45')
    })

    it('shows an own warm-up rest and an unset one with the rest between the sets', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      expect(text('[data-test="plan-exercise-warmup-label"]')).toBe('Aufwärm-Pause')
      expect(text('[data-test="plan-exercise-warmup-description"]')).toBe('1:00')
      expect(query('[data-test="plan-exercise-rest"]').nextElementSibling).toBe(query('[data-test="plan-exercise-warmup"]'))

      await click('[data-test="plan-exercise-warmup"]')
      expect(text('[data-test="plan-exercise-warmup-picker-empty"]')).toBe('Standard')
      await click('[data-test="plan-exercise-warmup-picker-empty"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { warmupRestSeconds: null } }])
      expect(text('[data-test="plan-exercise-warmup-description"]')).toBe('Standard · 2:30')
    })

    it('starts an unset warm-up rest at the rest between the sets and saves it in steps of 15 seconds', async () => {
      const planExercise = await mountTargets(ownPlan.id, ownCurls.id)
      expect(text('[data-test="plan-exercise-warmup-description"]')).toBe('Standard · 1:30')

      await click('[data-test="plan-exercise-warmup"]')
      expect(text('[data-test="plan-exercise-warmup-picker-display"]')).toBe('1:30min')
      await click('[data-test="plan-exercise-warmup-picker-done"]')
      expect(await patches()).toEqual([])

      await click('[data-test="plan-exercise-warmup"]')
      await keydown('[data-test="plan-exercise-warmup-picker-wheel"]', 'ArrowDown')
      await click('[data-test="plan-exercise-warmup-picker-done"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { warmupRestSeconds: 105 } }])
      expect(planExercise.warmupRestSeconds).toBe(105)
      expect(text('[data-test="plan-exercise-warmup-description"]')).toBe('1:45')
      expect(text('[data-test="plan-exercise-rest-description"]')).toBe('Standard · 1:30')
      expect((await storedPlanExercise(ownPlan.id, ownCurls.id)).warmupRestSeconds).toBe(105)
    })

    it('starts an unset weight at 0', async () => {
      await mountTargets(ownPlan.id, ownCurls.id)

      await click('[data-test="plan-exercise-weight"]')

      expect(text('[data-test="plan-exercise-weight-picker-display"]')).toBe('0kg')
    })

    it('saves a weight in half steps from the direct input', async () => {
      await mountTargets(ownPlan.id, ownCurls.id)

      await click('[data-test="plan-exercise-weight"]')
      await click('[data-test="plan-exercise-weight-picker-display"]')
      const input = query('[data-test="plan-exercise-weight-picker-input"]')
      input.value = '12,5'
      input.dispatchEvent(new Event('input'))
      input.dispatchEvent(new Event('blur'))
      await flushPromises()
      await click('[data-test="plan-exercise-weight-picker-done"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { targetWeight: 12.5 } }])
      expect(text('[data-test="plan-exercise-weight-description"]')).toBe('12,5 kg')
    })

    it('saves the training day at once', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-day"]')
      await click('[data-test="plan-exercise-day-option-BOTH"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { dayType: 'BOTH' } }])
      expect((await storedPlanExercise(ownPlan.id, firstBench.id)).dayType).toBe('BOTH')
    })
  })

  describe('Sync', () => {
    it('sends the changed target to the plan exercise of its plan', async () => {
      const requests = []
      server.use(http.patch(apiUrl('/plans/:id/exercises/:planExerciseId'), async ({ params, request }) => {
        requests.push({ params, body: await request.json() })
        return HttpResponse.json({ ...firstBench, sets: 5 })
      }))
      await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-sets"]')
      await keydown('[data-test="plan-exercise-sets-picker-wheel"]', 'ArrowDown')
      await click('[data-test="plan-exercise-sets-picker-done"]')
      await syncNow()

      expect(requests).toEqual([{ params: { id: ownPlan.id, planExerciseId: firstBench.id }, body: { sets: 5 } }])
      expect(await listEntries()).toEqual([])
    })
  })
})
