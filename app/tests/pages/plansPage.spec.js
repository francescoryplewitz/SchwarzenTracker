import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import planSnapshot from '../fixtures/planSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import PlansPage from '../../src/pages/plansPage.vue'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { listEntries } from '../../src/offline/outbox.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getPlan, patchPlan } from '../../src/plans/planStore.js'
import { refreshFailedCount } from '../../src/outbox/unsentEntries.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

const [systemPlan, ownPlan, emptyPlan] = planSnapshot

const mountPage = async () => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/plans')
  await router.isReady()
  const { wrapper } = mountWithQuasar(PlansPage, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

const query = selector => document.querySelector(selector)
const rowLabels = wrapper => wrapper.findAll('[data-test^="plan-row-"][data-test$="-label"]').map(label => label.text())
const subtitle = wrapper => wrapper.find('[data-test="ui-app-page-header-subtitle"]').text()

const typeSearch = async (wrapper, text) => {
  await wrapper.find('[data-test="plans-search-input"]').setValue(text)
  await flushPromises()
}

const clickInDocument = async (selector) => {
  query(selector).click()
  await flushPromises()
}

beforeEach(async () => {
  await syncNow()
  await refreshFailedCount()
})

afterEach(async () => {
  await stopSync()
})

describe('PlansPage', () => {
  describe('List', () => {
    it('lists all stored plans sorted by name with the count', async () => {
      const { wrapper } = await mountPage()

      expect(rowLabels(wrapper)).toEqual([emptyPlan.name, ownPlan.name, systemPlan.name])
      expect(subtitle(wrapper)).toBe('3 von 3 Plänen')
      expect(wrapper.find('[data-test="unsent-notice"]').exists()).toBe(false)
    })

    it('shows the empty state without any plan', async () => {
      server.use(http.get(apiUrl('/plans/snapshot'), () => HttpResponse.json([])))
      await syncNow()
      const { wrapper } = await mountPage()

      expect(wrapper.find('[data-test="plans-empty"]').text()).toContain('Noch keine Pläne')
      expect(wrapper.find('[data-test="plan-list"]').exists()).toBe(false)
      expect(subtitle(wrapper)).toBe('0 von 0 Plänen')
    })

    it('reloads the list after a sync brought new server data', async () => {
      const { wrapper } = await mountPage()
      server.use(http.get(apiUrl('/plans/snapshot'), () => HttpResponse.json([systemPlan])))

      await syncNow()
      await flushPromises()

      expect(rowLabels(wrapper)).toEqual([systemPlan.name])
    })

    it('marks a rejected plan and shows the unsent notice', async () => {
      server.use(http.patch(apiUrl('/plans/:id'), () => HttpResponse.json(apiErrors.planNotFound, { status: 404 })))
      await patchPlan(await getPlan(ownPlan.id), { name: 'Oberkörper' })
      await syncNow()
      const { wrapper } = await mountPage()

      expect(wrapper.find('[data-test="unsent-notice"]').exists()).toBe(true)
      expect(wrapper.find(`[data-test="plan-row-${ownPlan.id}-unsent"]`).text()).toBe('Nicht übertragen')
      expect(wrapper.find(`[data-test="plan-row-${systemPlan.id}-unsent"]`).exists()).toBe(false)
    })
  })

  describe('Search and filters', () => {
    it('finds plans by a part of the name and counts the matches', async () => {
      const { wrapper } = await mountPage()

      await typeSearch(wrapper, 'ober')

      expect(rowLabels(wrapper)).toEqual([ownPlan.name])
      expect(subtitle(wrapper)).toBe('1 von 3 Plänen')
    })

    it('shows no matches with a reset that brings back all plans', async () => {
      const { wrapper } = await mountPage()

      await typeSearch(wrapper, 'Rücken')

      expect(wrapper.find('[data-test="plans-no-results"]').text()).toContain('Keine Treffer')
      await wrapper.find('[data-test="plans-reset"]').trigger('click')
      await flushPromises()

      expect(rowLabels(wrapper)).toHaveLength(3)
      expect(wrapper.find('[data-test="plans-search-input"]').element.value).toBe('')
    })

    it('filters by muscle group and kind and removes a filter through its chip', async () => {
      const { wrapper } = await mountPage()

      await wrapper.find('[data-test="plans-search-filter"]').trigger('click')
      await flushPromises()
      await clickInDocument('[data-test="plan-filter-QUADS"]')

      expect(rowLabels(wrapper)).toEqual([systemPlan.name])
      expect(wrapper.find('[data-test="plans-chips"] [data-test="plans-chip-muscleGroups-QUADS"]').text()).toContain('Quadrizeps')

      await clickInDocument('[data-test="plan-filter-own"]')

      expect(rowLabels(wrapper)).toEqual([])
      await wrapper.find('[data-test="plans-chip-muscleGroups-QUADS"]').trigger('click')
      await flushPromises()

      expect(rowLabels(wrapper)).toEqual([emptyPlan.name, ownPlan.name])
    })
  })

  describe('Create', () => {
    it('creates a plan from the sheet and opens it', async () => {
      const { wrapper, router } = await mountPage()

      await wrapper.find('[data-test="plans-create"]').trigger('click')
      await flushPromises()
      const input = query('[data-test="plan-create-name"]')
      input.value = 'Ganzkörper'
      input.dispatchEvent(new Event('input'))
      await flushPromises()
      await clickInDocument('[data-test="plan-create-submit"]')

      const [entry] = await listEntries()
      expect(entry.kind).toBe('planCreate')
      expect(router.currentRoute.value.path).toBe(`/plans/${entry.entityId}`)
    })
  })
})
