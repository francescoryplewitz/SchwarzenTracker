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
  it('renders the title on an opaque surface without accent, link or optional slots', () => {
    const wrapper = mountCard()

    expect(wrapper.element.tagName).toBe('DIV')
    expect(wrapper.find('[data-test="ui-card-title"]').text()).toBe('Push Day A')
    expect(wrapper.classes()).not.toContain('ui-card--accent')
    expect(wrapper.classes()).not.toContain('ui-card--highlight')
    expect(wrapper.find('[data-test="ui-card-meta"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-card-footer"]').exists()).toBe(false)
  })

  it('shows the accent stripe', () => {
    const wrapper = mountCard({ accent: true })

    expect(wrapper.classes()).toContain('ui-card--accent')
  })

  it('shows the mint highlight', () => {
    const wrapper = mountCard({ highlight: true })

    expect(wrapper.classes()).toContain('ui-card--highlight')
  })

  it('renders badge, meta, default and footer slots', () => {
    const wrapper = mountCard({ testId: 'plan-card' }, {
      badge: '<span data-test="badge">Aktiv</span>',
      meta: '<span>4 Übungen</span>',
      default: '<p data-test="content">Inhalt</p>',
      footer: '<span>Zuletzt: Mo</span>'
    })

    expect(wrapper.find('.ui-card__head [data-test="badge"]').text()).toBe('Aktiv')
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
