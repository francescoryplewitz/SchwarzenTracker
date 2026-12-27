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
import '../setup/signedIn.js'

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
    it('lists all stored exercises grouped by muscle group without a count', async () => {
      const { wrapper } = await mountPage()

      expect(rowLabels(wrapper)).toEqual([systemExercise.name, ownExercise.name, otherSystemExercise.name])
      expect(wrapper.find('[data-test="ui-app-page-header-subtitle"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="ui-app-page-header-search"] [data-test="exercises-search"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="exercises-active-filter"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="unsent-notice"]').exists()).toBe(false)
    })

    it('shows the empty state without any exercise', async () => {
      server.use(http.get(apiUrl('/exercises/snapshot'), () => HttpResponse.json([])))
      await syncNow()
      const { wrapper } = await mountPage()

      expect(wrapper.find('[data-test="exercises-empty"]').text()).toContain('Noch keine Übungen')
      expect(wrapper.find('[data-test="exercise-list"]').exists()).toBe(false)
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
    it('finds exercises by a part of the name', async () => {
      const { wrapper } = await mountPage()

      await typeSearch(wrapper, 'curl')

      expect(rowLabels(wrapper)).toEqual([ownExercise.name])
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

    it('combines the groups of the filter sheet and names them in the filter line', async () => {
      const { wrapper } = await mountPage()

      await wrapper.find('[data-test="exercises-search-filter"]').trigger('click')
      await flushPromises()
      await clickInDocument('[data-test="exercise-filter-ISOLATION"]')
      expect(rowLabels(wrapper)).toEqual([ownExercise.name, otherSystemExercise.name])

      await clickInDocument('[data-test="exercise-filter-MACHINE"]')
      expect(rowLabels(wrapper)).toEqual([otherSystemExercise.name])
      expect(wrapper.find('[data-test="exercises-search-filter"]').text()).toContain('2')
      expect(wrapper.find('[data-test="exercises-filter-row-label"]').text()).toBe('Maschine, Isolation')
      expect(wrapper.find('[data-test="exercises-filter-row-muscles"]').exists()).toBe(false)
    })

    it('shows the filtered muscles as figure and groups by them', async () => {
      const { wrapper } = await mountPage()

      await wrapper.find('[data-test="exercises-search-filter"]').trigger('click')
      await flushPromises()
      await clickInDocument('[data-test="exercise-filter-TRICEPS"]')

      expect(wrapper.find('[data-test="exercises-filter-row-muscles-figures"]').attributes('aria-label')).toBe('Trizeps')
      expect(wrapper.find(`[data-test="exercise-group-TRICEPS"] [data-test="exercise-row-${systemExercise.id}"]`).exists()).toBe(true)
    })

    it('opens the filter from the filter line and clears it there without opening', async () => {
      const { wrapper } = await mountPage()
      await wrapper.find('[data-test="exercises-search-filter"]').trigger('click')
      await flushPromises()
      await clickInDocument('[data-test="exercise-filter-favorites"]')
      await clickInDocument('[data-test="exercise-filter-own"]')
      expect(wrapper.find('[data-test="exercises-filter-row-label"]').text()).toBe('Favoriten, Eigene')
      const sheet = wrapper.findComponent({ name: 'ExerciseFilterSheet' })
      sheet.vm.$emit('update:modelValue', false)
      await flushPromises()

      await wrapper.find('[data-test="exercises-filter-row"]').trigger('click')
      expect(sheet.props('modelValue')).toBe(true)
      sheet.vm.$emit('update:modelValue', false)
      await flushPromises()

      await wrapper.find('[data-test="exercises-filter-clear"]').trigger('click')
      expect(sheet.props('modelValue')).toBe(false)
      expect(wrapper.find('[data-test="exercises-active-filter"]').exists()).toBe(false)
      expect(rowLabels(wrapper)).toHaveLength(3)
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
