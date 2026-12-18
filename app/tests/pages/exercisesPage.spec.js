import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createMemoryHistory } from 'vue-router'
import { HttpResponse, http } from 'msw'
import { server } from '../setup/server.js'
import { apiUrl } from '../setup/handlers/session.js'
import exerciseSnapshot from '../fixtures/exerciseSnapshot.json'
import apiErrors from '../fixtures/apiErrors.json'
import ExercisesPage from '../../src/pages/exercisesPage.vue'
import { createAppRouter } from '../../src/router.js'
import '../../src/session/currentUser.js'
import { stopSync, syncNow } from '../../src/offline/sync.js'
import { getExercise, patchExercise } from '../../src/exercises/exerciseStore.js'
import { refreshFailedCount } from '../../src/outbox/unsentEntries.js'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'

const [systemExercise, ownExercise, otherSystemExercise] = exerciseSnapshot

const mountPage = async () => {
  const router = createAppRouter(createMemoryHistory())
  router.push('/exercises')
  await router.isReady()
  const { wrapper } = mountWithQuasar(ExercisesPage, { router, attachTo: document.body })
  await flushPromises()
  return { wrapper, router }
}

const query = selector => document.querySelector(selector)
const rowLabels = wrapper => wrapper.findAll('[data-test$="-label"]')
  .filter(label => label.attributes('data-test').startsWith('exercise-row-'))
  .map(label => label.text())
const subtitle = wrapper => wrapper.find('[data-test="ui-app-page-header-subtitle"]').text()

const typeSearch = async (wrapper, text) => {
  await wrapper.find('[data-test="exercises-search-input"]').setValue(text)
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

describe('ExercisesPage', () => {
  describe('List', () => {
    it('lists all stored exercises sorted by name with the count', async () => {
      const { wrapper } = await mountPage()

      expect(rowLabels(wrapper)).toEqual([otherSystemExercise.name, ownExercise.name, systemExercise.name])
      expect(subtitle(wrapper)).toBe('3 von 3 Übungen')
      expect(wrapper.find('[data-test="unsent-notice"]').exists()).toBe(false)
    })

    it('shows the empty state without any exercise', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json([])))
      await syncNow()
      const { wrapper } = await mountPage()

      expect(wrapper.find('[data-test="exercises-empty"]').text()).toContain('Noch keine Übungen')
      expect(wrapper.find('[data-test="exercise-list"]').exists()).toBe(false)
      expect(subtitle(wrapper)).toBe('0 von 0 Übungen')
    })

    it('reloads the list after a sync brought new server data', async () => {
      const { wrapper } = await mountPage()
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json([systemExercise])))

      await syncNow()
      await flushPromises()

      expect(rowLabels(wrapper)).toEqual([systemExercise.name])
    })

    it('marks a rejected exercise and shows the unsent notice', async () => {
      server.use(http.patch(apiUrl('/exercises/:id'), () => HttpResponse.json(apiErrors.exerciseForbidden, { status: 403 })))
      await patchExercise(await getExercise(ownExercise.id), { name: 'Curls' })
      await syncNow()
      const { wrapper } = await mountPage()

      expect(wrapper.find('[data-test="unsent-notice"]').exists()).toBe(true)
      expect(wrapper.find(`[data-test="exercise-row-${ownExercise.id}-unsent"]`).text()).toBe('Nicht übertragen')
      expect(wrapper.find(`[data-test="exercise-row-${systemExercise.id}-unsent"]`).exists()).toBe(false)
    })
  })

  describe('Search and filters', () => {
    it('finds exercises by a part of the name and counts the matches', async () => {
      const { wrapper } = await mountPage()

      await typeSearch(wrapper, 'curl')

      expect(rowLabels(wrapper)).toEqual([ownExercise.name])
      expect(subtitle(wrapper)).toBe('1 von 3 Übungen')
    })

    it('shows no matches with a reset that brings back all exercises', async () => {
      const { wrapper } = await mountPage()

      await typeSearch(wrapper, 'Kreuzheben')

      expect(wrapper.find('[data-test="exercises-no-results"]').text()).toContain('Keine Treffer')
      await wrapper.find('[data-test="exercises-reset"]').trigger('click')
      await flushPromises()

      expect(rowLabels(wrapper)).toHaveLength(3)
      expect(wrapper.find('[data-test="exercises-search-input"]').element.value).toBe('')
    })

    it('combines the groups of the filter sheet and shows them as removable chips', async () => {
      const { wrapper } = await mountPage()

      await wrapper.find('[data-test="exercises-search-filter"]').trigger('click')
      await flushPromises()
      await clickInDocument('[data-test="exercise-filter-ISOLATION"]')
      expect(rowLabels(wrapper)).toEqual([otherSystemExercise.name, ownExercise.name])

      await clickInDocument('[data-test="exercise-filter-MACHINE"]')
      expect(rowLabels(wrapper)).toEqual([otherSystemExercise.name])
      expect(wrapper.find('[data-test="exercises-search-filter"]').text()).toContain('2')

      await wrapper.find('[data-test="exercises-chip-equipment-MACHINE"]').trigger('click')
      await flushPromises()

      expect(rowLabels(wrapper)).toEqual([otherSystemExercise.name, ownExercise.name])
      expect(wrapper.find('[data-test="exercises-chips"] [data-test="exercises-chip-categories-ISOLATION"]').text()).toContain('Isolation')
    })

    it('keeps only favorites and own exercises with their chips', async () => {
      const { wrapper } = await mountPage()

      await wrapper.find('[data-test="exercises-search-filter"]').trigger('click')
      await flushPromises()
      await clickInDocument('[data-test="exercise-filter-favorites"]')

      expect(rowLabels(wrapper)).toEqual([systemExercise.name])
      expect(wrapper.find('[data-test="exercises-chip-favorites"]').text()).toContain('Favoriten')

      await wrapper.find('[data-test="exercises-chip-favorites"]').trigger('click')
      await clickInDocument('[data-test="exercise-filter-own"]')

      expect(rowLabels(wrapper)).toEqual([ownExercise.name])
      expect(wrapper.find('[data-test="exercises-chip-own"]').text()).toContain('Eigene')
    })
  })

  describe('Create', () => {
    it('creates the exercise from the sheet and opens its detail page', async () => {
      const { wrapper, router } = await mountPage()

      await wrapper.find('[data-test="exercises-create"]').trigger('click')
      await flushPromises()
      const name = query('[data-test="exercise-create-name"]')
      name.value = 'Ausfallschritte'
      name.dispatchEvent(new Event('input'))
      await clickInDocument('[data-test="exercise-create-category"]')
      await clickInDocument('[data-test="exercise-create-category-option-COMPOUND"]')
      await clickInDocument('[data-test="exercise-create-submit"]')

      const [, id] = router.currentRoute.value.path.match(/^\/exercises\/(.+)$/)
      expect(await getExercise(id)).toMatchObject({ name: 'Ausfallschritte', category: 'COMPOUND', isSystem: false })
    })
  })
})
