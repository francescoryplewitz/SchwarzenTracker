import { describe, expect, it } from 'vitest'
import { UiListGroup } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountGroup = props => mountWithQuasar(UiListGroup, {
  props,
  slots: { default: '<div data-test="row">Bankdrücken</div>' }
}).wrapper

describe('UiListGroup', () => {
  it('renders the caption above the slotted rows', () => {
    const wrapper = mountGroup({ caption: 'Brust & Trizeps', testId: 'chest' })

    const caption = wrapper.find('[data-test="chest-caption"]')
    expect(caption.text()).toBe('Brust & Trizeps')
    expect(caption.classes()).toContain('ui-eyebrow')
    expect(wrapper.find('.ui-list-group__rows [data-test="row"]').exists()).toBe(true)
  })

  it('shows every row as its own surface with cards', () => {
    const rows = props => mountGroup(props).find('.ui-list-group__rows').classes()

    expect(rows()).toEqual(['ui-list-group__rows', 'ui-group'])
    expect(rows({ cards: true })).toEqual(['ui-list-group__rows', 'ui-list-group__rows--cards'])
  })

  it('renders without caption', () => {
    const wrapper = mountGroup()

    expect(wrapper.find('[data-test="ui-list-group-caption"]').exists()).toBe(false)
  })
})
