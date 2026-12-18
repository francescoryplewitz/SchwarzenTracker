import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import { UiCard } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

// The kit has no vue-router; a minimal RouterLink renders the link target as href
const RouterLink = defineComponent({
  name: 'RouterLink',
  props: { to: { type: [String, Object], required: true } },
  setup: (props, { slots }) => () => h('a', { href: props.to }, slots.default())
})

const mountCard = (props, slots) => mountWithQuasar(UiCard, {
  props: { title: 'Push Day A', ...props },
  slots,
  global: { components: { RouterLink } }
}).wrapper

describe('UiCard', () => {
  it('renders the title on an opaque surface without link or optional slots', () => {
    const wrapper = mountCard()

    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.find('[data-test="ui-card-title"]').text()).toBe('Push Day A')
    expect(wrapper.find('.ui-card__badge').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-card-meta"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-card-footer"]').exists()).toBe(false)
  })

  it('renders badge, meta, default and footer slots', () => {
    const wrapper = mountCard({ testId: 'plan-card' }, {
      badge: '<span data-test="badge">Aktiv</span><span data-test="record">Rekord</span>',
      meta: '<span>4 Übungen</span>',
      default: '<p data-test="content">Inhalt</p>',
      footer: '<span>Zuletzt: Mo</span>'
    })

    // Several badges share the one badge row of the head
    expect(wrapper.find('.ui-card__head > .ui-card__badge > [data-test="badge"]').text()).toBe('Aktiv')
    expect(wrapper.find('.ui-card__head > .ui-card__badge > [data-test="record"]').text()).toBe('Rekord')
    expect(wrapper.find('[data-test="plan-card-meta"]').text()).toBe('4 Übungen')
    expect(wrapper.find('[data-test="content"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="plan-card-footer"]').text()).toBe('Zuletzt: Mo')
  })

  it('renders the whole card as a router link when to is set', () => {
    const wrapper = mountCard({ to: '/plans/1' })

    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes('href')).toBe('/plans/1')
    expect(wrapper.classes()).toContain('ui-card--link')
    expect(wrapper.find('[data-test="ui-card-title"]').text()).toBe('Push Day A')
  })
})
