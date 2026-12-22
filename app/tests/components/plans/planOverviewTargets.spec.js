import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { HttpResponse, http } from 'msw'
import { server } from '../../setup/server.js'
import { apiUrl } from '../../setup/handlers/session.js'
import planSnapshot from '../../fixtures/planSnapshot.json'
import PlanOverviewTargets from '../../../src/components/plans/planOverviewTargets.vue'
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
const bars = () => document.querySelectorAll('.plan-overview-targets__bar').length
const halvedBars = () => document.querySelectorAll('.plan-overview-targets__bar--sides').length
const restText = () => query('[data-test="plan-exercise-rest"]').parentElement.textContent.replace(/\s+/g, ' ').trim()
const isMuted = testId => query(`[data-test="${testId}"]`).classList.contains('ui-value-button--prefilled')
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
  mountWithQuasar(PlanOverviewTargets, { props: { planExercise, editable }, attachTo: document.body })
  await flushPromises()
  return planExercise
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanOverviewTargets', () => {
  describe('Values', () => {
    it('shows repetitions, weight, one bar per set, both rests and the note', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      expect(text('[data-test="plan-exercise-reps"]')).toBe('6–8Wdh.')
      expect(text('[data-test="plan-exercise-weight"]')).toBe('82,5kg')
      expect(text('[data-test="plan-exercise-sets"]')).toBe('4 Sätze')
      expect(bars()).toBe(4)
      expect(text('[data-test="plan-exercise-rest"]')).toBe('2:30')
      expect(text('[data-test="plan-exercise-warmup"]')).toBe('1:00')
      expect(isMuted('plan-exercise-rest')).toBe(false)
      expect(text('[data-test="plan-exercise-note-description"]')).toBe('Schulterblätter zusammenziehen')
    })

    it('shows an unset weight as "–" and unset rests muted with the rest that applies', async () => {
      await mountTargets(ownPlan.id, ownCurls.id)

      expect(text('[data-test="plan-exercise-weight"]')).toBe('–kg')
      expect(text('[data-test="plan-exercise-rest"]')).toBe('1:30')
      expect(text('[data-test="plan-exercise-warmup"]')).toBe('1:30')
      expect(isMuted('plan-exercise-rest')).toBe(true)
      expect(isMuted('plan-exercise-warmup')).toBe(true)
      expect(text('[data-test="plan-exercise-note-label"]')).toBe('Notiz hinzufügen')
    })

    it('shows the values without any control when not editable', async () => {
      await mountTargets(systemPlan.id, systemBench.id, false)

      expect(text('[data-test="plan-exercise-sets"]')).toBe('3 Sätze')
      expect(query('[data-test="plan-exercise-reps"]').tagName).toBe('SPAN')
      expect(query('[data-test="plan-exercise-reps"]').getAttribute('aria-label')).toContain('Wiederholungen')
      expect(document.querySelectorAll('button')).toHaveLength(0)
      expect(query('[data-test="plan-exercise-note"]')).toBe(null)
    })
  })

  describe('Sides', () => {
    it('switches an exercise that allows both to one side at a time and back', async () => {
      const planExercise = await mountTargets(ownPlan.id, ownCurls.id)
      expect(text('[data-test="plan-exercise-sides"]')).toBe('BeidseitigEinseitig')
      expect(query('[data-test="plan-exercise-per-side"]')).toBe(null)
      expect(restText()).toBe('Pause 1:30')
      expect(halvedBars()).toBe(0)

      await click('[data-test="plan-exercise-sides-UNILATERAL"]')

      expect(planExercise.unilateral).toBe(true)
      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { unilateral: true } }])
      expect(query('[data-test="plan-exercise-sides-UNILATERAL"]').getAttribute('aria-selected')).toBe('true')
      expect(text('[data-test="plan-exercise-per-side"]')).toBe('je Seite')
      expect(query('[data-test="plan-exercise-reps"]').getAttribute('aria-label')).toContain('Wiederholungen je Seite')
      expect(query('[data-test="plan-exercise-weight"]').getAttribute('aria-label')).toContain('Zielgewicht je Seite')
      expect(restText()).toBe('Pause 1:30 nach beiden Seiten')
      expect(text('[data-test="plan-exercise-sets"]')).toBe('3 Sätze')
      expect(halvedBars()).toBe(3)

      await click('[data-test="plan-exercise-sides-BILATERAL"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { unilateral: false } }])
      expect(query('[data-test="plan-exercise-per-side"]')).toBe(null)
      expect(halvedBars()).toBe(0)
    })

    it('saves nothing when the active side is tapped again', async () => {
      await mountTargets(ownPlan.id, ownCurls.id)

      await click('[data-test="plan-exercise-sides-BILATERAL"]')

      expect(await patches()).toEqual([])
    })

    it('has no switch and no side texts for an exercise with both sides only', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      expect(query('[data-test="plan-exercise-sides"]')).toBe(null)
      expect(query('[data-test="plan-exercise-per-side"]')).toBe(null)
      expect(halvedBars()).toBe(0)
    })

    it('shows the values per side without a switch for an exercise with one side only', async () => {
      const planExercise = await mountTargets(ownPlan.id, ownCurls.id)
      planExercise.exercise.laterality = 'UNILATERAL'
      await flushPromises()

      expect(query('[data-test="plan-exercise-sides"]')).toBe(null)
      expect(text('[data-test="plan-exercise-per-side"]')).toBe('je Seite')
      expect(halvedBars()).toBe(3)
    })

    it('has no switch when not editable', async () => {
      await mountTargets(ownPlan.id, ownCurls.id, false)

      expect(query('[data-test="plan-exercise-sides"]')).toBe(null)
    })
  })

  describe('Sets', () => {
    it('saves plus and minus at once in one entry', async () => {
      const planExercise = await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-sets-plus"]')
      await click('[data-test="plan-exercise-sets-plus"]')
      await click('[data-test="plan-exercise-sets-minus"]')

      expect(planExercise.sets).toBe(5)
      expect(bars()).toBe(5)
      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { sets: 5 } }])
    })

    it('stops at one and ten sets', async () => {
      const planExercise = await mountTargets(ownPlan.id, firstBench.id)

      planExercise.sets = 1
      await flushPromises()
      expect(text('[data-test="plan-exercise-sets"]')).toBe('1 Satz')
      expect(query('[data-test="plan-exercise-sets-minus"]').disabled).toBe(true)
      expect(query('[data-test="plan-exercise-sets-plus"]').disabled).toBe(false)

      planExercise.sets = 10
      await flushPromises()
      expect(query('[data-test="plan-exercise-sets-minus"]').disabled).toBe(false)
      expect(query('[data-test="plan-exercise-sets-plus"]').disabled).toBe(true)
    })
  })

  describe('Note', () => {
    it('saves the note when its sheet closes', async () => {
      await mountTargets(ownPlan.id, ownCurls.id)

      await click('[data-test="plan-exercise-note"]')
      const input = query('[data-test="plan-exercise-note-input"]')
      input.value = 'Ellbogen ruhig halten'
      input.dispatchEvent(new Event('input'))
      await flushPromises()
      await click('[data-test="plan-exercise-note-sheet-close"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { notes: 'Ellbogen ruhig halten' } }])
      expect(text('[data-test="plan-exercise-note-description"]')).toBe('Ellbogen ruhig halten')
    })
  })

  describe('Cleared note', () => {
    it('saves an emptied note and offers to add one again', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-note"]')
      const input = query('[data-test="plan-exercise-note-input"]')
      input.value = ''
      input.dispatchEvent(new Event('input'))
      await flushPromises()
      await click('[data-test="plan-exercise-note-sheet-close"]')

      const [{ payload }] = await patches()
      expect(payload.notes || null).toBe(null)
      expect(text('[data-test="plan-exercise-note-label"]')).toBe('Notiz hinzufügen')
    })
  })

  describe('Pickers', () => {
    it('saves both repetition values together from the range picker', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      await click('[data-test="plan-exercise-reps"]')
      await keydown('[data-test="plan-exercise-reps-picker-max"]', 'ArrowDown')
      await keydown('[data-test="plan-exercise-reps-picker-max"]', 'ArrowDown')
      await click('[data-test="plan-exercise-reps-picker-done"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { minReps: 6, maxReps: 10 } }])
      expect(text('[data-test="plan-exercise-reps"]')).toBe('6–10Wdh.')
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
      expect(text('[data-test="plan-exercise-weight"]')).toBe('–kg')
      expect(text('[data-test="plan-exercise-rest"]')).toBe('3:00')
      expect(isMuted('plan-exercise-rest')).toBe(true)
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
      expect(text('[data-test="plan-exercise-rest"]')).toBe('1:45')
    })

    it('shows an own warm-up rest and an unset one with the rest between the sets', async () => {
      await mountTargets(ownPlan.id, firstBench.id)

      expect(text('[data-test="plan-exercise-warmup"]')).toBe('1:00')

      await click('[data-test="plan-exercise-warmup"]')
      expect(text('[data-test="plan-exercise-warmup-picker-empty"]')).toBe('Standard')
      await click('[data-test="plan-exercise-warmup-picker-empty"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { warmupRestSeconds: null } }])
      expect(text('[data-test="plan-exercise-warmup"]')).toBe('2:30')
    })

    it('starts an unset warm-up rest at the rest between the sets and saves it in steps of 15 seconds', async () => {
      const planExercise = await mountTargets(ownPlan.id, ownCurls.id)
      expect(text('[data-test="plan-exercise-warmup"]')).toBe('1:30')

      await click('[data-test="plan-exercise-warmup"]')
      expect(text('[data-test="plan-exercise-warmup-picker-display"]')).toBe('1:30min')
      await click('[data-test="plan-exercise-warmup-picker-done"]')
      expect(await patches()).toEqual([])

      await click('[data-test="plan-exercise-warmup"]')
      await keydown('[data-test="plan-exercise-warmup-picker-wheel"]', 'ArrowDown')
      await click('[data-test="plan-exercise-warmup-picker-done"]')

      expect(await patches()).toEqual([{ parentId: ownPlan.id, payload: { warmupRestSeconds: 105 } }])
      expect(planExercise.warmupRestSeconds).toBe(105)
      expect(text('[data-test="plan-exercise-warmup"]')).toBe('1:45')
      expect(text('[data-test="plan-exercise-rest"]')).toBe('1:30')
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
      expect(text('[data-test="plan-exercise-weight"]')).toBe('12,5kg')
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

      await click('[data-test="plan-exercise-sets-plus"]')
      await syncNow()

      expect(requests).toEqual([{ params: { id: ownPlan.id, planExerciseId: firstBench.id }, body: { sets: 5 } }])
      expect(await listEntries()).toEqual([])
    })
  })
})
