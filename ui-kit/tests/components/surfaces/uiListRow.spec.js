import { describe, expect, it, vi } from 'vitest'
import { UiListRow } from '../../../src/components/surfaces/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountRow = (props, options = {}) => mountWithQuasar(UiListRow, {
  props: { label: 'Bankdrücken', ...props },
  ...options
}).wrapper

describe('UiListRow', () => {
  it('renders only the label by default and emits click', async () => {
    const wrapper = mountRow()

    expect(wrapper.find('[data-test="ui-list-row-label"]').text()).toBe('Bankdrücken')
    expect(wrapper.find('.ui-list-row__icon').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-list-row-value"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-list-row-chevron"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-list-row-description"]').exists()).toBe(false)
    expect(wrapper.attributes('role')).toBe('button')
    expect(wrapper.classes()).toContain('ui-list-row--default')
    expect(wrapper.classes()).not.toContain('ui-list-row--selected')
    expect(wrapper.attributes('aria-current')).toBeUndefined()

    await wrapper.trigger('click')

    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it('renders icon, value, chevron and the end slot', () => {
    const wrapper = mountRow(
      { icon: icons.tracker.exercise, value: 'Brust', chevron: true, testId: 'bench' },
      { slots: { end: '<span data-test="check">✓</span>' } }
    )

    expect(wrapper.classes()).toContain('ui-list-row--icon')
    expect(wrapper.find('.ui-list-row__icon .q-icon').classes()).toContain(icons.tracker.exercise)
    expect(wrapper.find('[data-test="bench-value"]').text()).toBe('Brust')
    expect(wrapper.find('[data-test="check"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="bench-chevron"]').classes()).toContain(icons.navigation.chevronRight)
  })

  it('shows the number in the icon field instead of an icon', () => {
    const wrapper = mountRow({ number: 2, icon: icons.tracker.exercise, testId: 'plan-exercise' })

    expect(wrapper.classes()).toContain('ui-list-row--icon')
    expect(wrapper.find('[data-test="plan-exercise-number"]').text()).toBe('2')
    expect(wrapper.find('.ui-list-row__icon .q-icon').exists()).toBe(false)
  })

  it('dims the value with valueMuted', () => {
    const wrapper = mountRow({ value: 'Standard · 1:30', valueMuted: true })

    expect(wrapper.find('[data-test="ui-list-row-value"]').classes()).toContain('ui-list-row__value--muted')
    expect(mountRow({ value: '4' }).find('[data-test="ui-list-row-value"]').classes()).not.toContain('ui-list-row__value--muted')
  })

  it('renders a description line and a badge next to the label', () => {
    const wrapper = mountRow(
      { description: 'Brust, Trizeps · Langhantel · Verbund' },
      { slots: { badge: '<span data-test="own">Eigene</span>' } }
    )

    expect(wrapper.find('[data-test="ui-list-row-description"]').text()).toBe('Brust, Trizeps · Langhantel · Verbund')
    expect(wrapper.find('.ui-list-row__heading [data-test="own"]').exists()).toBe(true)
  })

  it('cuts the description off by default and wraps it with wrap', () => {
    const description = 'Zwei Oberkörper-Tage im Wechsel: A schwer, B mit mehr Wiederholungen.'

    expect(mountRow({ description }).find('[data-test="ui-list-row-description"]').classes()).not.toContain('ui-list-row__description--wrap')

    const wrapper = mountRow({ label: 'Beschreibung', description, wrap: true })

    expect(wrapper.find('[data-test="ui-list-row-description"]').classes()).toContain('ui-list-row__description--wrap')
    expect(wrapper.find('[data-test="ui-list-row-description"]').text()).toBe(description)
  })

  it('renders a wrapping note line in the negative tone', () => {
    const wrapper = mountRow({ note: 'Die Übung wird in einem Trainingsplan verwendet.' })

    expect(wrapper.find('[data-test="ui-list-row-note"]').text()).toBe('Die Übung wird in einem Trainingsplan verwendet.')
  })

  it('is no button and emits no click when not clickable', async () => {
    const wrapper = mountRow({ clickable: false })

    expect(wrapper.attributes('role')).toBeUndefined()
    expect(wrapper.attributes('tabindex')).toBeUndefined()

    await wrapper.trigger('click')

    expect(wrapper.emitted('click')).toBeUndefined()
  })

  it('renders a numeric zero value', () => {
    const wrapper = mountRow({ value: 0 })

    expect(wrapper.find('[data-test="ui-list-row-value"]').text()).toBe('0')
  })

  it('marks the selected row', () => {
    const wrapper = mountRow({ selected: true })

    expect(wrapper.classes()).toContain('ui-list-row--selected')
    expect(wrapper.attributes('aria-current')).toBe('true')
  })

  it('applies the negative and the accent tone', () => {
    expect(mountRow({ tone: 'negative' }).classes()).toContain('ui-list-row--negative')
    expect(mountRow({ label: 'Übung hinzufügen', icon: icons.action.add, tone: 'accent', chevron: true }).classes()).toContain('ui-list-row--accent')
  })

  it.each(['positive', 'negative', 'warning'])('colors only the icon field with iconTone %s', (iconTone) => {
    const wrapper = mountRow({ icon: icons.status.positive, iconTone })

    expect(wrapper.find('[data-test="ui-list-row-icon"]').classes()).toContain(`ui-list-row__icon--${iconTone}`)
    expect(wrapper.classes()).toContain('ui-list-row--default')
  })

  it('renders the icon field without a tone by default', () => {
    const wrapper = mountRow({ icon: icons.tracker.workout })

    expect(wrapper.find('[data-test="ui-list-row-icon"]').classes()).toEqual(['ui-list-row__icon'])
  })

  it('accepts only positive, negative and warning as iconTone', () => {
    const { validator } = UiListRow.props.iconTone

    expect(['positive', 'negative', 'warning'].map(validator)).toEqual([true, true, true])
    expect(validator('accent')).toBe(false)
  })

  it('accepts only default, accent and negative as tone', () => {
    const { validator } = UiListRow.props.tone

    expect(['default', 'accent', 'negative'].map(validator)).toEqual([true, true, true])
    expect(validator('positive')).toBe(false)
  })

  it('renders a router link when to is set and navigates on click', async () => {
    // Quasar resolves links through $router; the kit has no vue-router, so a minimal router stands in
    const router = {
      resolve: to => ({ href: `#${to}`, matched: [], params: {} }),
      push: vi.fn(() => Promise.resolve())
    }
    const wrapper = mountRow({ to: '/exercises/1' }, {
      global: { config: { globalProperties: { $router: router, $route: { matched: [], params: {} } } } }
    })

    expect(wrapper.element.tagName).toBe('A')
    expect(wrapper.attributes('href')).toBe('#/exercises/1')

    await wrapper.trigger('click')

    expect(router.push).toHaveBeenCalledWith('/exercises/1')
    expect(wrapper.emitted('click')).toHaveLength(1)
  })
})
