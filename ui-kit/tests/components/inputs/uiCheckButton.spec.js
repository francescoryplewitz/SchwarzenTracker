import { describe, expect, it } from 'vitest'
import { UiCheckButton } from '../../../src/components/inputs/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountCheck = props => mountWithQuasar(UiCheckButton, {
  props: { checked: false, label: 'Satz 4 abhaken', ...props }
}).wrapper

describe('UiCheckButton', () => {
  it('shows an open check with its name', () => {
    const wrapper = mountCheck()

    expect(wrapper.attributes('aria-label')).toBe('Satz 4 abhaken')
    expect(wrapper.attributes('aria-pressed')).toBe('false')
    expect(wrapper.classes()).not.toContain('ui-check-button--on')
    expect(wrapper.find('.q-icon').classes()).toContain(icons.form.check)
  })

  it('fills the check once checked', () => {
    const wrapper = mountCheck({ checked: true })

    expect(wrapper.attributes('aria-pressed')).toBe('true')
    expect(wrapper.classes()).toContain('ui-check-button--on')
  })

  it('emits toggle', async () => {
    const wrapper = mountCheck()

    await wrapper.trigger('click')

    expect(wrapper.emitted('toggle')).toHaveLength(1)
  })
})
