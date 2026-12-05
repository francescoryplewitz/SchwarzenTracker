import { describe, expect, it } from 'vitest'
import { nextTick, ref } from 'vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import UiNumberInput from '../../../src/components/inputs/uiNumberInput.vue'
import { rules } from '../../../src/validation.js'
import { blurField } from './blurField.js'

const mountInput = (props = {}, locale = 'de-DE') => {
  const mounted = mountWithQuasar(UiNumberInput, {
    attachTo: document.body,
    locale: ref(locale),
    props: {
      modelValue: 82.5,
      label: 'Arbeitsgewicht',
      'onUpdate:modelValue': value => mounted.wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return mounted
}

const field = wrapper => wrapper.get('[data-test="ui-number-input"]')

const type = async (wrapper, text) => {
  await field(wrapper).setValue(text)
  await blurField(field(wrapper).element)
}

describe('UiNumberInput', () => {
  describe('locale format', () => {
    it('shows the value with a comma for de-DE', () => {
      const { wrapper } = mountInput()

      expect(field(wrapper).element.value).toBe('82,5')
    })

    it('shows the value with a dot for en-US', () => {
      const { wrapper } = mountInput({}, 'en-US')

      expect(field(wrapper).element.value).toBe('82.5')
    })

    it('reformats when the locale switches', async () => {
      const { wrapper, locale } = mountInput()

      locale.value = 'en-US'
      await nextTick()

      expect(field(wrapper).element.value).toBe('82.5')
    })

    it('pads to the given decimals without digit grouping', () => {
      const { wrapper } = mountInput({ modelValue: 1250, decimals: 1 })

      expect(field(wrapper).element.value).toBe('1250,0')
    })

    it('shows an empty field for null and the unit label as suffix', () => {
      const { wrapper } = mountInput({ modelValue: null, unitLabel: 'kg' })

      expect(field(wrapper).element.value).toBe('')
      expect(wrapper.get('[data-test="ui-number-input-unit"]').text()).toBe('kg')
    })
  })

  describe('commit rules', () => {
    it('parses a comma input, emits a number and commits on blur', async () => {
      const { wrapper } = mountInput()

      await type(wrapper, '85,25')

      expect(wrapper.emitted('update:modelValue')).toEqual([[85.25]])
      expect(wrapper.emitted('commit')).toHaveLength(1)
      expect(field(wrapper).element.value).toBe('85,25')
    })

    it('accepts a dot as decimal separator in de-DE', async () => {
      const { wrapper } = mountInput()

      await type(wrapper, '90.5')

      expect(wrapper.emitted('update:modelValue')).toEqual([[90.5]])
    })

    it('commits on Enter after an edit', async () => {
      const { wrapper } = mountInput({}, 'en-US')

      await field(wrapper).setValue('100')
      await field(wrapper).trigger('keydown', { key: 'Enter' })

      expect(wrapper.emitted('update:modelValue')).toEqual([[100]])
      expect(wrapper.emitted('commit')).toHaveLength(1)
    })

    it('does not commit without an edit', async () => {
      const { wrapper } = mountInput()

      await field(wrapper).trigger('keydown', { key: 'Enter' })
      await blurField(field(wrapper).element)

      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('emits null for a cleared field', async () => {
      const { wrapper } = mountInput()

      await type(wrapper, '')

      expect(wrapper.emitted('update:modelValue')).toEqual([[null]])
      expect(field(wrapper).element.value).toBe('')
    })

    it('rounds to decimals and clamps to min and max', async () => {
      const { wrapper } = mountInput({ decimals: 1, min: 0, max: 500 })

      await type(wrapper, '82,46')
      await type(wrapper, '900')
      await type(wrapper, '-3')

      expect(wrapper.emitted('update:modelValue')).toEqual([[82.5], [500], [0]])
    })

    it('emits the parsed value while typing and commits only on blur', async () => {
      const { wrapper } = mountInput({ decimals: 0 })

      await field(wrapper).setValue('90,4')

      expect(wrapper.emitted('update:modelValue')).toEqual([[90]])
      expect(wrapper.emitted('commit')).toBeUndefined()
      expect(field(wrapper).element.value).toBe('90,4')

      await blurField(field(wrapper).element)

      expect(wrapper.emitted('commit')).toHaveLength(1)
      expect(field(wrapper).element.value).toBe('90')
    })

    it('keeps the last number for text that is no number and has no rule', async () => {
      const { wrapper } = mountInput()

      await type(wrapper, 'abc')

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(field(wrapper).element.value).toBe('82,5')
    })

    it('emits nothing while disabled', async () => {
      const { wrapper } = mountInput({ disable: true })

      await type(wrapper, '70')

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()
    })
  })

  describe('validation and errors', () => {
    it('shows the rule message for text that is no number and keeps the text', async () => {
      const { wrapper } = mountInput({ rules: [rules.number('Bitte gib eine Zahl ein.')] })

      await type(wrapper, '8x')

      expect(wrapper.emitted('commit')).toBeUndefined()
      expect(wrapper.get('[data-test="ui-number-input-error"]').text()).toBe('Bitte gib eine Zahl ein.')
      expect(field(wrapper).element.value).toBe('8x')
    })

    it('clears the rule message while typing', async () => {
      const { wrapper } = mountInput({ rules: [rules.required('Pflichtfeld')] })

      await type(wrapper, '')
      expect(wrapper.find('[data-test="ui-number-input-error"]').exists()).toBe(true)

      await field(wrapper).setValue('5')
      expect(wrapper.find('[data-test="ui-number-input-error"]').exists()).toBe(false)
    })

    it('marks the field invalid and links the error line', async () => {
      const { wrapper } = mountInput({ rules: [rules.required('Pflichtfeld')] })

      expect(field(wrapper).attributes('aria-invalid')).toBeUndefined()

      await type(wrapper, '')

      const errorId = wrapper.get('[data-test="ui-number-input-error"]').attributes('id')
      expect(field(wrapper).attributes('aria-invalid')).toBe('true')
      expect(field(wrapper).attributes('aria-describedby')).toBe(errorId)
    })

    it('shows an error message from the parent', () => {
      const { wrapper } = mountInput({ errorMessage: 'Speichern fehlgeschlagen.', testId: 'weight' })

      expect(wrapper.get('[data-test="weight-error"]').text()).toBe('Speichern fehlgeschlagen.')
    })
  })
})
