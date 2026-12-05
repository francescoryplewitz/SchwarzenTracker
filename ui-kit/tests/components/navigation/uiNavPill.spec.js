import { describe, expect, it } from 'vitest'
import { defineComponent } from 'vue'
import { UiNavPill } from '../../../src/components/navigation/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

// The kit has no vue-router; a minimal RouterLink renders the link target as href
const RouterLink = defineComponent({
  name: 'RouterLink',
  props: { to: { type: String, required: true } },
  template: '<a :href="to" @click.prevent><slot /></a>'
})

const items = [
  { value: 'training', label: 'Training', icon: icons.navigation.training },
  { value: 'plans', label: 'Pläne', icon: icons.navigation.plans },
  { value: 'exercises', label: 'Übungen', icon: icons.tracker.workout },
  { value: 'statistics', label: 'Statistik', icon: icons.navigation.statistics }
]

const mountPill = (props = {}, global = {}) => {
  const mounted = mountWithQuasar(UiNavPill, {
    global,
    props: {
      modelValue: 'exercises',
      items,
      'onUpdate:modelValue': value => mounted.wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return mounted.wrapper
}

const item = (wrapper, value) => wrapper.get(`[data-test="ui-nav-pill-${value}"]`)

describe('UiNavPill', () => {
  it('renders a glass nav with icon above label for every item', () => {
    const wrapper = mountPill()

    const root = wrapper.get('[data-test="ui-nav-pill"]')
    expect(root.element.tagName).toBe('NAV')
    expect(root.classes()).toContain('ui-glass--liquid')
    expect(wrapper.findAll('.ui-nav-pill__item')).toHaveLength(4)
    const plans = item(wrapper, 'plans')
    expect(plans.element.tagName).toBe('BUTTON')
    expect(plans.find(`.ui-nav-pill__icon.${icons.navigation.plans}`).exists()).toBe(true)
    expect(plans.get('.ui-nav-pill__label').text()).toBe('Pläne')
  })

  it('marks only the active item', () => {
    const wrapper = mountPill()

    expect(item(wrapper, 'exercises').classes()).toContain('ui-nav-pill__item--active')
    expect(item(wrapper, 'exercises').attributes('aria-current')).toBe('page')
    expect(wrapper.findAll('.ui-nav-pill__item--active')).toHaveLength(1)
    expect(item(wrapper, 'training').attributes('aria-current')).toBeUndefined()
  })

  it('emits the value and moves the active state on click', async () => {
    const wrapper = mountPill()

    await item(wrapper, 'statistics').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([['statistics']])
    expect(item(wrapper, 'statistics').classes()).toContain('ui-nav-pill__item--active')
    expect(item(wrapper, 'exercises').classes()).not.toContain('ui-nav-pill__item--active')
  })

  it('renders router links for items with to and still emits on click', async () => {
    const linked = items.map(entry => ({ ...entry, to: `/${entry.value}` }))
    const wrapper = mountPill({ items: linked }, { components: { RouterLink } })

    const plans = item(wrapper, 'plans')
    expect(plans.element.tagName).toBe('A')
    expect(plans.attributes('href')).toBe('/plans')
    expect(plans.attributes('type')).toBeUndefined()

    await plans.trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([['plans']])
  })
})
