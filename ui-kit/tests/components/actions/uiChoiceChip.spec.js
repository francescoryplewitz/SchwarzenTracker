import { describe, expect, it } from 'vitest'
import { UiChoiceChip } from '../../../src/components/actions/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountChip = selected => mountWithQuasar(UiChoiceChip, {
  props: { label: 'Kraft', selected }
}).wrapper

describe('UiChoiceChip', () => {
  it('shows an unselected chip and selects on click', async () => {
    const wrapper = mountChip(false)

    expect(wrapper.text()).toBe('Kraft')
    expect(wrapper.attributes('aria-pressed')).toBe('false')

    await wrapper.trigger('click')

    expect(wrapper.emitted('update:selected')).toEqual([[true]])
  })

  it('marks the selected chip and deselects on click', async () => {
    const wrapper = mountChip(true)

    expect(wrapper.classes()).toContain('ui-choice-chip--selected')
    expect(wrapper.attributes('aria-pressed')).toBe('true')

    await wrapper.trigger('click')

    expect(wrapper.emitted('update:selected')).toEqual([[false]])
  })
})
