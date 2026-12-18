import { describe, expect, it } from 'vitest'
import { UiSearchBar } from '../../../src/components/navigation/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountBar = (props = {}) => {
  const mounted = mountWithQuasar(UiSearchBar, {
    props: {
      modelValue: '',
      placeholder: 'Übung suchen',
      filterLabel: 'Filter',
      'onUpdate:modelValue': value => mounted.wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return mounted.wrapper
}

describe('UiSearchBar', () => {
  it('renders a liquid glass pill with search icon, placeholder and filter button', () => {
    const wrapper = mountBar({ modelValue: 'Bank' })

    expect(wrapper.get('[data-test="ui-search-bar"]').classes()).toContain('ui-glass')
    expect(wrapper.find(`.ui-search-bar__icon.${icons.form.search}`).exists()).toBe(true)
    const input = wrapper.get('[data-test="ui-search-bar-input"]')
    expect(input.element.value).toBe('Bank')
    expect(input.attributes('placeholder')).toBe('Übung suchen')
    expect(input.attributes('aria-label')).toBe('Übung suchen')
    const filter = wrapper.get('[data-test="ui-search-bar-filter"]')
    expect(filter.attributes('aria-label')).toBe('Filter')
    expect(filter.find(`.${icons.form.filter}`).exists()).toBe(true)
  })

  it('emits every typed value', async () => {
    const wrapper = mountBar()

    await wrapper.get('[data-test="ui-search-bar-input"]').setValue('Kreuz')

    expect(wrapper.emitted('update:modelValue')).toEqual([['Kreuz']])
    expect(wrapper.get('[data-test="ui-search-bar-input"]').element.value).toBe('Kreuz')
  })

  it('emits filter on the filter button', async () => {
    const wrapper = mountBar()

    await wrapper.get('[data-test="ui-search-bar-filter"]').trigger('click')

    expect(wrapper.emitted('filter')).toHaveLength(1)
  })

  it('turns the filter button mint with the count and back to the frame at zero', async () => {
    const wrapper = mountBar({ filterCount: 2 })

    expect(wrapper.get('[data-test="ui-search-bar-filter"] [data-test="ui-icon-button-count"]').text()).toBe('2')
    expect(wrapper.get('[data-test="ui-search-bar-filter"]').classes()).toContain('ui-icon-button--tint')
    await wrapper.setProps({ filterCount: 0 })

    expect(wrapper.find('[data-test="ui-icon-button-count"]').exists()).toBe(false)
    expect(wrapper.get('[data-test="ui-search-bar-filter"]').classes()).toContain('ui-icon-button--outline')
  })

  it('renders no filter button without filterLabel', () => {
    const wrapper = mountBar({ filterLabel: undefined })

    expect(wrapper.find('[data-test="ui-search-bar-filter"]').exists()).toBe(false)
    expect(wrapper.classes()).toContain('ui-search-bar--plain')
    expect(wrapper.find('[data-test="ui-search-bar-input"]').exists()).toBe(true)
  })

  it('prefixes the selectors with testId', () => {
    const wrapper = mountBar({ testId: 'exercise-search' })

    expect(wrapper.find('[data-test="exercise-search-input"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="exercise-search-filter"]').exists()).toBe(true)
  })
})
