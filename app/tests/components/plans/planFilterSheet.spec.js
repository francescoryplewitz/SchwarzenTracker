import { describe, expect, it } from 'vitest'
import { reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import PlanFilterSheet from '../../../src/components/plans/planFilterSheet.vue'
import { createFilters } from '../../../src/components/plans/planFilters.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.querySelector(selector)

const click = async (selector) => {
  query(selector).click()
  await flushPromises()
}

const mountSheet = async (filters) => {
  const { wrapper } = mountWithQuasar(PlanFilterSheet, { props: { modelValue: true, filters }, attachTo: document.body })
  await flushPromises()
  return wrapper
}

describe('PlanFilterSheet', () => {
  it('changes the filters of the list in place', async () => {
    const filters = reactive(createFilters())
    await mountSheet(filters)

    expect(document.querySelector('[data-test="plan-filter-muscle-groups-caption"]').textContent.trim()).toBe('Muskelgruppe')
    await click('[data-test="plan-filter-CHEST"]')
    await click('[data-test="plan-filter-BACK"]')
    await click('[data-test="plan-filter-CHEST"]')
    await click('[data-test="plan-filter-favorites"]')
    await click('[data-test="plan-filter-own"]')

    expect(filters).toEqual({ muscleGroups: ['BACK'], onlyFavorites: true, onlyOwn: true, onlySystem: false })
  })

  it('keeps "Nur eigene" and "Nur System" exclusive', async () => {
    const filters = reactive(createFilters())
    await mountSheet(filters)

    await click('[data-test="plan-filter-own"]')
    await click('[data-test="plan-filter-system"]')
    expect(filters).toMatchObject({ onlyOwn: false, onlySystem: true })

    await click('[data-test="plan-filter-own"]')
    expect(filters).toMatchObject({ onlyOwn: true, onlySystem: false })

    await click('[data-test="plan-filter-own"]')
    expect(filters).toMatchObject({ onlyOwn: false, onlySystem: false })
  })

  it('resets all filters', async () => {
    const filters = reactive({ muscleGroups: ['BACK', 'CALVES'], onlyFavorites: true, onlyOwn: true, onlySystem: false })
    await mountSheet(filters)

    await click('[data-test="plan-filter-reset"]')

    expect(filters).toEqual(createFilters())
  })

  it('emits the close of the sheet', async () => {
    const wrapper = await mountSheet(reactive(createFilters()))

    await click('[data-test="plan-filter-sheet-close"]')

    expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
  })
})
