import { describe, expect, it } from 'vitest'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import UiCheckboxInput from '../../../src/components/inputs/uiCheckboxInput.vue'

const mountInput = (props = {}) => {
  const { wrapper } = mountWithQuasar(UiCheckboxInput, {
    props: {
      modelValue: false,
      label: 'Als Favorit markieren',
      'onUpdate:modelValue': value => wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return wrapper
}

const control = wrapper => wrapper.get('[data-test="ui-checkbox-input"]')

describe('UiCheckboxInput', () => {
  it('renders label and description with the label as accessible name', () => {
    const wrapper = mountInput({ description: 'Die Übung erscheint oben in deiner Auswahl.' })

    expect(control(wrapper).text()).toContain('Als Favorit markieren')
    expect(control(wrapper).text()).toContain('Die Übung erscheint oben in deiner Auswahl.')
    expect(control(wrapper).attributes('aria-label')).toBe('Als Favorit markieren')
    expect(control(wrapper).attributes('role')).toBe('checkbox')
  })

  it('links the description to the control', () => {
    const wrapper = mountInput({ description: 'Die Übung erscheint oben in deiner Auswahl.' })

    const descriptionId = wrapper.get('.ui-checkbox-input__description').attributes('id')
    expect(control(wrapper).attributes('aria-describedby')).toBe(descriptionId)
  })

  it('omits the description when none is given', () => {
    const wrapper = mountInput()

    expect(wrapper.find('.ui-checkbox-input__description').exists()).toBe(false)
    expect(control(wrapper).attributes('aria-describedby')).toBeUndefined()
    expect(control(wrapper).attributes('aria-invalid')).toBeUndefined()
  })

  it('emits the new value and commits immediately on click', async () => {
    const wrapper = mountInput()

    await control(wrapper).trigger('click')
    expect(control(wrapper).attributes('aria-checked')).toBe('true')

    await control(wrapper).trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([[true], [false]])
    expect(wrapper.emitted('commit')).toHaveLength(2)
  })

  it('commits on keyboard activation', async () => {
    const wrapper = mountInput()

    await control(wrapper).trigger('keyup', { keyCode: 32 })

    expect(wrapper.emitted('update:modelValue')).toEqual([[true]])
    expect(wrapper.emitted('commit')).toHaveLength(1)
  })

  it('emits nothing while disabled', async () => {
    const wrapper = mountInput({ disable: true })

    await control(wrapper).trigger('click')

    expect(control(wrapper).attributes('aria-disabled')).toBe('true')
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    expect(wrapper.emitted('commit')).toBeUndefined()
  })

  it('shows an error message and marks a pending save', () => {
    const wrapper = mountInput({ errorMessage: 'Speichern fehlgeschlagen.', pending: true, testId: 'favorite' })

    expect(wrapper.get('[data-test="favorite-error"]').text()).toBe('Speichern fehlgeschlagen.')
    expect(wrapper.get('[data-test="favorite"]').attributes('aria-busy')).toBe('true')
  })

  it('marks the control invalid and links description and error', () => {
    const wrapper = mountInput({ description: 'Oben in deiner Auswahl.', errorMessage: 'Speichern fehlgeschlagen.' })

    const descriptionId = wrapper.get('.ui-checkbox-input__description').attributes('id')
    const errorId = wrapper.get('[data-test="ui-checkbox-input-error"]').attributes('id')
    expect(control(wrapper).attributes('aria-invalid')).toBe('true')
    expect(control(wrapper).attributes('aria-describedby')).toBe(`${descriptionId} ${errorId}`)
  })
})
