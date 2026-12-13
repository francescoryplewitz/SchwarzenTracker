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

  it('shows the label as tooltip on hover', async () => {
    const wrapper = mountButton()

    await wrapper.trigger('pointerenter')

    await vi.waitFor(() => {
      expect(document.body.querySelector('.q-tooltip').textContent).toContain('Bearbeiten')
    })
  })

  it('uses the plain variant by default without a count badge', () => {
    const wrapper = mountButton()

    expect(wrapper.classes()).toContain('ui-icon-button--plain')
    expect(wrapper.find('[data-test="ui-icon-button-count"]').exists()).toBe(false)
  })

  it.each(['tint', 'outline'])('applies the %s variant class', (variant) => {
    const wrapper = mountButton({ variant })

    expect(wrapper.classes()).toContain(`ui-icon-button--${variant}`)
    expect(wrapper.classes()).not.toContain('ui-glass--liquid')
  })

  it('renders the glass variant as liquid glass', () => {
    const wrapper = mountButton({ variant: 'glass' })

    expect(wrapper.classes()).toContain('ui-icon-button--glass')
    expect(wrapper.classes()).toContain('ui-glass--liquid')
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
})
