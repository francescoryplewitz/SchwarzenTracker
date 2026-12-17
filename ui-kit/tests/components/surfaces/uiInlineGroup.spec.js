import { describe, expect, it } from 'vitest'
import { UiInlineGroup } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountGroup = props => mountWithQuasar(UiInlineGroup, {
  props,
  slots: { default: '<button data-test="chip">Brust</button><button data-test="chip">Trizeps</button>' }
}).wrapper

describe('UiInlineGroup', () => {
  it('renders the caption above the slotted items', () => {
    const wrapper = mountGroup({ caption: 'Muskelgruppen', testId: 'muscles' })

    const caption = wrapper.find('[data-test="muscles-caption"]')
    expect(caption.text()).toBe('Muskelgruppen')
    expect(caption.classes()).toContain('ui-eyebrow')
    expect(wrapper.findAll('[data-test="muscles"] .ui-inline-group__items > [data-test="chip"]')).toHaveLength(2)
  })

  it('renders without caption', () => {
    const wrapper = mountGroup()

    expect(wrapper.find('[data-test="ui-inline-group-caption"]').exists()).toBe(false)
    expect(wrapper.findAll('[data-test="ui-inline-group"] [data-test="chip"]')).toHaveLength(2)
  })
})
