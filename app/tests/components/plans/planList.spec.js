import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import planSnapshot from '../../fixtures/planSnapshot.json'
import PlanList from '../../../src/components/plans/planList.vue'
import { createAppRouter } from '../../../src/router.js'
import '../../../src/session/currentUser.js'
import { listEntries } from '../../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan, listPlans } from '../../../src/plans/planStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import '../../setup/signedIn.js'

const [systemPlan, ownPlan, emptyPlan] = planSnapshot

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()

const mountList = async (failedIds = new Set()) => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/plans')
  await router.isReady()
  mountWithQuasar(PlanList, { router, props: { plans: reactive(await listPlans()), failedIds }, attachTo: document.body })
  await flushPromises()
  return router
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanList', () => {
  it('shows each plan with its summary and muscles and marks own plans', async () => {
    await mountList()

    expect(query(`[data-test="plan-row-${systemPlan.id}-kind"]`)).toBe(null)
    expect(text(`[data-test="plan-row-${ownPlan.id}-kind"]`)).toBe('Eigener')
    expect(text(`[data-test="plan-row-${ownPlan.id}-description"]`)).toBe('3 Übungen · 10 Sätze')
    expect(query(`[data-test="plan-row-${ownPlan.id}-muscles-figures"]`).getAttribute('aria-label')).toBe('Brust, Schultern, Bizeps, Trizeps, Unterarme')
    expect(query(`[data-test="plan-row-${emptyPlan.id}-muscles-figures"]`).getAttribute('aria-label')).toBe('Nicht trainiert')
    expect(text(`[data-test="plan-row-${emptyPlan.id}-description"]`)).toBe('Keine Übungen')
    expect(query(`[data-test="plan-row-${ownPlan.id}-unsent"]`)).toBe(null)
  })

  it('marks the plans with a failed entry', async () => {
    await mountList(new Set([ownPlan.id]))

    expect(text(`[data-test="plan-row-${ownPlan.id}-unsent"]`)).toBe('Nicht übertragen')
    expect(query(`[data-test="plan-row-${systemPlan.id}-unsent"]`)).toBe(null)
  })

  it('opens the tapped plan', async () => {
    const router = await mountList()

    query(`[data-test="plan-row-${ownPlan.id}"]`).click()
    await flushPromises()

    expect(router.currentRoute.value.path).toBe(`/plans/${ownPlan.id}`)
  })

  it('toggles the favorite in the row without opening the plan', async () => {
    const router = await mountList()

    query(`[data-test="plan-row-${ownPlan.id}-favorite"]`).click()
    await flushPromises()

    expect((await getPlan(ownPlan.id)).isFavorite).toBe(true)
    expect(query(`[data-test="plan-row-${ownPlan.id}-favorite"]`).getAttribute('aria-label')).toBe('Favorit entfernen')
    expect((await listEntries()).map(({ kind, entityId, payload }) => ({ kind, entityId, payload })))
      .toEqual([{ kind: 'planFavoritePatch', entityId: ownPlan.id, payload: { isFavorite: true } }])
    expect(router.currentRoute.value.path).toBe('/plans')
  })
})
