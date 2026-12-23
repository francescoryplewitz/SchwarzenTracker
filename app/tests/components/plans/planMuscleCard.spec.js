import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import planSnapshot from '../../fixtures/planSnapshot.json'
import PlanMuscleCard from '../../../src/components/plans/planMuscleCard.vue'
import '../../../src/session/currentUser.js'
import { stopSync, syncNow } from '../../../src/offline/sync.js'
import { getPlan } from '../../../src/plans/planStore.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const [systemPlan, ownPlan, emptyPlan] = planSnapshot

const query = selector => document.querySelector(selector)
const text = selector => query(selector).textContent.trim()

const mountCard = async (id) => {
  mountWithQuasar(PlanMuscleCard, { props: { plan: await getPlan(id) }, attachTo: document.body })
  await flushPromises()
}

beforeEach(async () => {
  await syncNow()
})

afterEach(async () => {
  await stopSync()
})

describe('PlanMuscleCard', () => {
  it('shows the total sets without a kind badge and the sets per muscle group of a system plan', async () => {
    await mountCard(systemPlan.id)

    expect(text('[data-test="plan-muscles-title"]')).toBe('5 Sätze')
    expect(query('[data-test="plan-kind"]')).toBe(null)
    expect(text('[data-test="plan-muscles-map-legend-title"]')).toBe('Sätze je Muskelgruppe')
    expect(text('[data-test="plan-muscles-map-legend-QUADS"]')).toContain('Quadrizeps')
    expect(text('[data-test="plan-muscles-map-legend-QUADS"]')).toContain('2')
  })

  it('marks an own plan', async () => {
    await mountCard(ownPlan.id)

    expect(text('[data-test="plan-muscles-title"]')).toBe('10 Sätze')
    expect(text('[data-test="plan-kind"]')).toBe('Eigener Plan')
  })

  it('shows "Keine Sätze" for an empty plan', async () => {
    await mountCard(emptyPlan.id)

    expect(text('[data-test="plan-muscles-title"]')).toBe('Keine Sätze')
  })
})
