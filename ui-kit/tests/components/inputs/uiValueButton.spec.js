import { describe, expect, it } from 'vitest'
import { UiValueButton } from '../../../src/components/inputs/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountButton = props => mountWithQuasar(UiValueButton, {
  props: { value: '82,5', unit: 'kg', label: 'Gewicht', ...props }
}).wrapper

describe('UiValueButton', () => {
  it('shows value and unit as an entered capsule with an accessible name', () => {
    const wrapper = mountButton()

    expect(wrapper.element.tagName).toBe('BUTTON')
    expect(wrapper.text()).toBe('82,5kg')
    expect(wrapper.find('small').text()).toBe('kg')
    expect(wrapper.attributes('aria-label')).toBe('Gewicht 82,5 kg')
    expect(wrapper.classes()).not.toContain('ui-value-button--prefilled')
  })

  it('marks a prefilled value', () => {
    expect(mountButton({ prefilled: true }).classes()).toContain('ui-value-button--prefilled')
  })

  it('shows the large size as a button and as a static value', () => {
    expect(mountButton().classes()).not.toContain('ui-value-button--large')
    expect(mountButton({ size: 'large' }).classes()).toContain('ui-value-button--large')

    const sample = mountWithQuasar(UiValueButton, { props: { value: '60', unit: 'kg', static: true, size: 'large' } }).wrapper
    expect(sample.element.tagName).toBe('SPAN')
    expect(sample.classes()).toContain('ui-value-button--large')
    expect(sample.find('small').text()).toBe('kg')
  })

  it('drops the capsule with plain', () => {
    expect(mountButton().classes()).not.toContain('ui-value-button--plain')
    expect(mountButton({ plain: true }).classes()).toContain('ui-value-button--plain')
  })

  it('drops minimum width and padding with compact', () => {
    expect(mountButton().classes()).not.toContain('ui-value-button--compact')
    expect(mountButton({ size: 'large', plain: true, compact: true }).classes()).toContain('ui-value-button--compact')
  })

  it('emits click', async () => {
    const wrapper = mountButton({ testId: 'set-weight' })

    await wrapper.find('[data-test="set-weight"]').trigger('click')

    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it('renders a static value as plain text with the same look and without click', async () => {
    const { wrapper } = mountWithQuasar(UiValueButton, {
      props: { value: '80', unit: 'kg', static: true, prefilled: true, testId: 'legend-prefilled' }
    })

    const sample = wrapper.find('[data-test="legend-prefilled"]')
    expect(sample.element.tagName).toBe('SPAN')
    expect(sample.text()).toBe('80kg')
    expect(sample.classes()).toEqual(expect.arrayContaining(['ui-value-button', 'ui-value-button--static', 'ui-value-button--prefilled']))
    expect(sample.attributes('aria-label')).toBeUndefined()

    await sample.trigger('click')

    expect(wrapper.emitted('click')).toBeUndefined()
  })

  it('shows a static value without capsule', () => {
    expect(mountButton({ static: true, plain: true }).classes()).toEqual(
      expect.arrayContaining(['ui-value-button--static', 'ui-value-button--plain']))
  })
})
