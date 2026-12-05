import { describe, expect, it } from 'vitest'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import UiTextInput from '../../../src/components/inputs/uiTextInput.vue'
import { rules } from '../../../src/validation.js'
import { blurField } from './blurField.js'

// Mounts with a live v-model so rules see the typed value like in a real form
const mountInput = (props = {}) => {
  const { wrapper } = mountWithQuasar(UiTextInput, {
    attachTo: document.body,
    props: {
      modelValue: 'Bankdrücken',
      label: 'Name der Übung',
      'onUpdate:modelValue': value => wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return wrapper
}

const field = wrapper => wrapper.get('[data-test="ui-text-input"]')

const blur = wrapper => blurField(field(wrapper).element)

describe('UiTextInput', () => {
  it('renders the label above the field and links it to the input', () => {
    const wrapper = mountInput({ placeholder: 'z. B. Schrägbank' })
    const label = wrapper.get('label.ui-field__label')

    expect(label.text()).toBe('Name der Übung')
    expect(label.attributes('for')).toBe(field(wrapper).attributes('id'))
    expect(field(wrapper).element.value).toBe('Bankdrücken')
    expect(field(wrapper).attributes('placeholder')).toBe('z. B. Schrägbank')
  })

  describe('commit rules', () => {
    it('commits on blur after an edit', async () => {
      const wrapper = mountInput()

      await field(wrapper).setValue('Bankdrücken eng')
      await blur(wrapper)

      expect(wrapper.emitted('update:modelValue')).toEqual([['Bankdrücken eng']])
      expect(wrapper.emitted('commit')).toHaveLength(1)
    })

    it('commits on Enter after an edit', async () => {
      const wrapper = mountInput()

      await field(wrapper).setValue('Schrägbank')
      await field(wrapper).trigger('keydown', { key: 'Enter' })

      expect(wrapper.emitted('commit')).toHaveLength(1)
    })

    it('does not commit on blur or Enter without an edit', async () => {
      const wrapper = mountInput()

      await field(wrapper).trigger('keydown', { key: 'Enter' })
      await blur(wrapper)

      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('commits only once per edit', async () => {
      const wrapper = mountInput()

      await field(wrapper).setValue('Schrägbank')
      await field(wrapper).trigger('keydown', { key: 'Enter' })
      await blur(wrapper)

      expect(wrapper.emitted('commit')).toHaveLength(1)
    })

    it('keeps Enter for line breaks when autogrow is set and commits on blur', async () => {
      const wrapper = mountInput({ autogrow: true })

      expect(field(wrapper).element.tagName).toBe('TEXTAREA')
      await field(wrapper).setValue('Zeile eins')
      await field(wrapper).trigger('keydown', { key: 'Enter' })
      expect(wrapper.emitted('commit')).toBeUndefined()

      await blur(wrapper)
      expect(wrapper.emitted('commit')).toHaveLength(1)
    })

    it('emits nothing while disabled', async () => {
      const wrapper = mountInput({ disable: true })

      expect(field(wrapper).element.disabled).toBe(true)
      await field(wrapper).setValue('Nicht speichern')
      await field(wrapper).trigger('keydown', { key: 'Enter' })
      await blur(wrapper)

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()
    })
  })

  describe('validation and errors', () => {
    it('blocks the commit and shows the rule message while a rule fails', async () => {
      const wrapper = mountInput({ rules: [rules.required('Bitte gib einen Namen ein.')] })

      await field(wrapper).setValue('')
      await blur(wrapper)

      expect(wrapper.emitted('commit')).toBeUndefined()
      expect(wrapper.get('[data-test="ui-text-input-error"]').text()).toBe('Bitte gib einen Namen ein.')
      expect(wrapper.get('.ui-field').classes()).toContain('ui-field--error')
    })

    it('clears the rule message on typing and commits once the value is valid', async () => {
      const wrapper = mountInput({ rules: [rules.required('Bitte gib einen Namen ein.')] })

      await field(wrapper).setValue('')
      await blur(wrapper)
      await field(wrapper).setValue('Kurzhantel')

      expect(wrapper.find('[data-test="ui-text-input-error"]').exists()).toBe(false)
      await blur(wrapper)
      expect(wrapper.emitted('commit')).toHaveLength(1)
    })

    it('shows an error message from the parent', () => {
      const wrapper = mountInput({ errorMessage: 'Speichern fehlgeschlagen.' })

      expect(wrapper.get('[data-test="ui-text-input-error"]').text()).toBe('Speichern fehlgeschlagen.')
    })

    it('uses the testId prefix for its hooks', async () => {
      const wrapper = mountInput({ testId: 'exercise-name', errorMessage: 'Fehler' })

      expect(wrapper.find('[data-test="exercise-name"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="exercise-name-error"]').exists()).toBe(true)
    })

    it('shows a spinner instead of the error icon while pending', () => {
      const wrapper = mountInput({ pending: true, errorMessage: 'Fehler' })

      expect(wrapper.find('.q-spinner').exists()).toBe(true)
    })
  })
})
