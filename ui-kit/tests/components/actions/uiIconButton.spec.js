import { describe, expect, it, vi } from 'vitest'
import { UiIconButton } from '../../../src/components/actions/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountButton = props => mountWithQuasar(UiIconButton, {
  attachTo: document.body,
  props: { label: 'Bearbeiten', icon: icons.action.edit, ...props }
}).wrapper

describe('UiIconButton', () => {
  it('uses the label as aria-label and emits click', async () => {
    const wrapper = mountButton()
    const button = wrapper.find('[data-test="ui-icon-button"]')

    expect(button.attributes('aria-label')).toBe('Bearbeiten')
    expect(button.find('.q-icon').classes()).toContain(icons.action.edit)

    await button.trigger('click')

    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it.each(['outline', 'tint', 'solid', 'plain'])('shows the variant %s', (variant) => {
    expect(mountButton({ variant }).classes()).toContain(`ui-icon-button--${variant}`)
  })

  it('shows the label as tooltip on hover', async () => {
    const wrapper = mountButton()

    await wrapper.trigger('pointerenter')

    await vi.waitFor(() => {
      expect(document.body.querySelector('.q-tooltip').textContent).toContain('Bearbeiten')
    })
  })

  it('uses the outline variant by default without a count badge', () => {
    const wrapper = mountButton()

    expect(wrapper.classes()).toContain('ui-icon-button--outline')
    expect(wrapper.find('[data-test="ui-icon-button-count"]').exists()).toBe(false)
  })

  it.each(['tint', 'outline'])('applies the %s variant class', (variant) => {
    const wrapper = mountButton({ variant })

    expect(wrapper.classes()).toContain(`ui-icon-button--${variant}`)
  })

  it('accepts only tint and outline as variant', () => {
    const { validator } = UiIconButton.props.variant

    expect(['tint', 'outline'].map(validator)).toEqual([true, true])
    expect(['soft', 'glass'].map(validator)).toEqual([false, false])
  })

  it('shows the count badge', () => {
    const wrapper = mountButton({ count: 3 })

    expect(wrapper.find('[data-test="ui-icon-button-count"]').text()).toBe('3')
  })

  it('marks the active state only when set', () => {
    expect(mountButton().classes()).not.toContain('ui-icon-button--active')
    expect(mountButton({ active: true }).classes()).toContain('ui-icon-button--active')
  })
  it.each(['positive', 'warning', 'negative'])('applies the %s tone', (tone) => {
    const button = mountButton({ icon: icons.tracker.feedbackClean, tone }).find('[data-test="ui-icon-button"]')

    expect(button.classes()).toContain(`ui-icon-button--tone-${tone}`)
  })

  it('has no tone by default and accepts only positive, warning and negative', () => {
    const button = mountButton().find('[data-test="ui-icon-button"]')
    const { validator } = UiIconButton.props.tone

    expect(button.classes().some(name => name.startsWith('ui-icon-button--tone-'))).toBe(false)
    expect(['positive', 'warning', 'negative'].map(validator)).toEqual([true, true, true])
    expect(validator('accent')).toBe(false)
  })

  it('emits no click while disabled', async () => {
    const wrapper = mountButton({ disable: true })

    await wrapper.trigger('click')

    expect(wrapper.attributes('disabled')).toBeDefined()
    expect(wrapper.emitted('click')).toBeUndefined()
  })
})
