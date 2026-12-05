import { describe, expect, it } from 'vitest'
import { UiTabPill } from '../../../src/components/navigation/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const items = [
  { value: 'all', label: 'Alle', count: 128 },
  { value: 'favorites', label: 'Favoriten', count: 12 },
  { value: 'own', label: 'Eigene' }
]

const mountPill = (props = {}) => {
  const mounted = mountWithQuasar(UiTabPill, {
    props: {
      modelValue: 'all',
      items,
      'onUpdate:modelValue': value => mounted.wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return mounted.wrapper
}

const tab = (wrapper, value) => wrapper.get(`[data-test="ui-tab-pill-${value}"]`)
const thumb = wrapper => wrapper.find('[data-test="ui-tab-pill-thumb"]')

describe('UiTabPill', () => {
  it('renders a glass tablist with one tab per item, label and count', () => {
    const wrapper = mountPill()

    const root = wrapper.get('[data-test="ui-tab-pill"]')
    expect(root.attributes('role')).toBe('tablist')
    expect(root.classes()).toContain('ui-glass--liquid')
    expect(wrapper.findAll('[role="tab"]')).toHaveLength(3)
    expect(tab(wrapper, 'all').text()).toContain('Alle')
    expect(wrapper.get('[data-test="ui-tab-pill-favorites-count"]').text()).toBe('12')
    expect(wrapper.find('[data-test="ui-tab-pill-own-count"]').exists()).toBe(false)
  })

  it('marks the active tab with aria-selected and places the thumb under it', () => {
    const wrapper = mountPill({ modelValue: 'favorites' })

    expect(tab(wrapper, 'favorites').attributes('aria-selected')).toBe('true')
    expect(tab(wrapper, 'favorites').classes()).toContain('ui-tab-pill__tab--active')
    expect(tab(wrapper, 'all').attributes('aria-selected')).toBe('false')
    expect(thumb(wrapper).attributes('style')).toContain('--ui-tab-pill-index: 1')
    expect(wrapper.get('[data-test="ui-tab-pill"]').attributes('style')).toContain('--ui-tab-pill-count: 3')
  })

  it('switches the tab on click and slides the thumb', async () => {
    const wrapper = mountPill()

    await tab(wrapper, 'own').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([['own']])
    expect(tab(wrapper, 'own').attributes('aria-selected')).toBe('true')
    expect(thumb(wrapper).attributes('style')).toContain('--ui-tab-pill-index: 2')
  })

  it('hides the thumb when no tab matches', () => {
    const wrapper = mountPill({ modelValue: null })

    expect(thumb(wrapper).exists()).toBe(false)
    expect(wrapper.findAll('[aria-selected="true"]')).toHaveLength(0)
  })
})
