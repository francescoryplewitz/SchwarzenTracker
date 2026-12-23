import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import ExerciseFilterSheet from '../../../src/components/exercises/exerciseFilterSheet.vue'
import { createFilters } from '../../../src/components/exercises/exerciseFilters.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.querySelector(selector)

const mountSheet = async () => {
  // Reactive like on the page, so figure and chips follow
  const filters = reactive(createFilters())
  mountWithQuasar(ExerciseFilterSheet, { props: { modelValue: true, filters }, attachTo: document.body })
  await flushPromises()
  return filters
}

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

describe('ExerciseFilterSheet', () => {
  it('offers all muscle groups, equipment and categories', async () => {
    await mountSheet()

    expect(document.querySelectorAll('[data-test="exercise-filter-sheet"] .ui-choice-chip')).toHaveLength(31)
    expect(query('[data-test="exercise-filter-sheet-title"]').textContent).toBe('Filter')
    expect(['muscleGroups', 'equipment', 'categories'].map(section => query(`[data-test="exercise-filter-group-${section}-caption"]`).textContent.trim()))
      .toEqual(['Muskelgruppe', 'Ausrüstung', 'Kategorie'])
    expect(query('[data-test="exercise-filter-group-equipment"] [data-test="exercise-filter-CABLE"]')).not.toBe(null)
  })

  it('changes the filters at once', async () => {
    const filters = await mountSheet()

    await click('[data-test="exercise-filter-CHEST"]')
    await click('[data-test="exercise-filter-BACK"]')
    await click('[data-test="exercise-filter-CHEST"]')
    await click('[data-test="exercise-filter-CABLE"]')
    await click('[data-test="exercise-filter-CARDIO"]')
    await click('[data-test="exercise-filter-favorites"]')
    await click('[data-test="exercise-filter-own"]')

    expect(filters).toEqual({ muscleGroups: ['BACK'], equipment: ['CABLE'], categories: ['CARDIO'], onlyFavorites: true, onlyOwn: true })
  })

  it('chooses muscle groups on the figure, in step with the chips', async () => {
    const filters = await mountSheet()
    const muscle = (view, key) => query(`[data-test="exercise-filter-map-${view}-${key}"]`)

    muscle('front', 'CHEST').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await click('[data-test="exercise-filter-BACK"]')

    expect(filters.muscleGroups).toEqual(['CHEST', 'BACK'])
    expect(query('[data-test="exercise-filter-CHEST"]').getAttribute('aria-pressed')).toBe('true')
    expect(muscle('back', 'BACK').getAttribute('aria-pressed')).toBe('true')

    muscle('front', 'CHEST').dispatchEvent(new MouseEvent('click', { bubbles: true }))
    await flushPromises()
    expect(filters.muscleGroups).toEqual(['BACK'])
  })

  it('resets every filter from the footer', async () => {
    const filters = await mountSheet()
    await click('[data-test="exercise-filter-ABS"]')
    await click('[data-test="exercise-filter-own"]')

    await click('[data-test="exercise-filter-reset"]')

    expect(filters).toEqual(createFilters())
  })
})
