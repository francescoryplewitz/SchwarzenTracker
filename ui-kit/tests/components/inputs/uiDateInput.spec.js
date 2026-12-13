import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { nextTick, ref } from 'vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import UiDateInput from '../../../src/components/inputs/uiDateInput.vue'
import { rules } from '../../../src/validation.js'

const mountInput = (props = {}, locale = 'de-DE') => {
  const mounted = mountWithQuasar(UiDateInput, {
    attachTo: document.body,
    locale: ref(locale),
    props: {
      modelValue: '2026-12-05',
      label: 'Startdatum',
      pickerTitle: 'Startdatum wählen',
      doneLabel: 'Fertig',
      closeLabel: 'Schließen',
      'onUpdate:modelValue': value => mounted.wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return mounted
}

const field = wrapper => wrapper.get('[data-test="ui-date-input"]')
const picker = () => document.querySelector('[data-test="ui-date-input-picker"]')

const openPicker = async (wrapper) => {
  await field(wrapper).trigger('click')
  await flushPromises()
}

const clickDay = async (day) => {
  const buttons = Array.from(picker().querySelectorAll('.q-date__calendar-item--in button'))
  buttons.find(button => button.textContent.trim() === day).click()
  await flushPromises()
}

const clickDone = async () => {
  document.querySelector('[data-test="ui-date-input-done"]').click()
  await flushPromises()
}

describe('UiDateInput', () => {
  describe('locale format', () => {
    it('shows the ISO date as dd.mm.yyyy for de-DE', () => {
      const { wrapper } = mountInput()

      expect(field(wrapper).element.value).toBe('05.12.2026')
      expect(field(wrapper).element.readOnly).toBe(true)
    })

    it('shows the ISO date as mm/dd/yyyy for en-US and follows a locale switch', async () => {
      const { wrapper, locale } = mountInput({}, 'en-US')
      expect(field(wrapper).element.value).toBe('12/05/2026')

      locale.value = 'de-DE'
      await nextTick()
      expect(field(wrapper).element.value).toBe('05.12.2026')
    })

    it('shows an empty field without a date', () => {
      const { wrapper } = mountInput({ modelValue: null, placeholder: 'TT.MM.JJJJ' })

      expect(field(wrapper).element.value).toBe('')
      expect(field(wrapper).attributes('placeholder')).toBe('TT.MM.JJJJ')
    })

    it('names months in the kit locale inside the picker', async () => {
      const { wrapper } = mountInput({}, 'en-US')

      await openPicker(wrapper)

      expect(picker().textContent).toContain('December')
    })
  })

  describe('picker', () => {
    it('opens the kit sheet with title, close button and done button on click', async () => {
      const { wrapper } = mountInput()

      await openPicker(wrapper)

      expect(picker().classList).toContain('ui-sheet')
      expect(document.querySelector('[data-test="ui-date-input-picker-title"]').textContent.trim()).toBe('Startdatum wählen')
      expect(document.querySelector('[data-test="ui-date-input-picker-close"]').getAttribute('aria-label')).toBe('Schließen')
      expect(document.querySelector('[data-test="ui-date-input-done"]').textContent).toContain('Fertig')
      expect(picker().textContent).toContain('Dezember')
    })

    it('opens on Enter', async () => {
      const { wrapper } = mountInput()

      await field(wrapper).trigger('keydown', { key: 'Enter' })
      await flushPromises()

      expect(picker()).not.toBeNull()
    })

    it('emits the ISO date and commits on done', async () => {
      const { wrapper } = mountInput()

      await openPicker(wrapper)
      await clickDay('12')
      await clickDone()

      expect(wrapper.emitted('update:modelValue')).toEqual([['2026-12-12']])
      expect(wrapper.emitted('commit')).toHaveLength(1)
      expect(field(wrapper).element.value).toBe('12.12.2026')
    })

    it('does not commit when done is pressed without a change', async () => {
      const { wrapper } = mountInput()

      await openPicker(wrapper)
      await clickDone()

      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('does not commit a picked date when the sheet is dismissed without done', async () => {
      const { wrapper } = mountInput()

      await openPicker(wrapper)
      await clickDay('12')
      document.querySelector('.q-dialog__backdrop').dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))

      await vi.waitFor(() => expect(picker()).toBeNull())
      expect(wrapper.emitted('commit')).toBeUndefined()
      expect(field(wrapper).element.value).toBe('05.12.2026')
    })

    it('does not commit a picked date when the sheet is closed with the close button', async () => {
      const { wrapper } = mountInput()

      await openPicker(wrapper)
      await clickDay('12')
      document.querySelector('[data-test="ui-date-input-picker-close"]').click()

      await vi.waitFor(() => expect(picker()).toBeNull())
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(field(wrapper).element.value).toBe('05.12.2026')
    })

    it('starts from the saved date again after a dismissed pick', async () => {
      const { wrapper } = mountInput()

      await openPicker(wrapper)
      await clickDay('12')
      document.querySelector('[data-test="ui-date-input-picker-close"]').click()
      await vi.waitFor(() => expect(picker()).toBeNull())
      await openPicker(wrapper)
      await clickDone()

      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('neither opens nor emits while disabled', async () => {
      const { wrapper } = mountInput({ disable: true })

      await openPicker(wrapper)
      await wrapper.get('.q-field__control').trigger('click')
      await flushPromises()

      expect(picker()).toBeNull()
      expect(wrapper.emitted('commit')).toBeUndefined()
    })
  })

  describe('validation and errors', () => {
    it('blocks the commit and shows the rule message when a rule fails', async () => {
      const { wrapper } = mountInput({ rules: [rules.required('Bitte wähle ein Datum.')] })

      await openPicker(wrapper)
      await clickDay('5')
      await clickDone()

      expect(wrapper.emitted('commit')).toBeUndefined()
      expect(wrapper.get('[data-test="ui-date-input-error"]').text()).toBe('Bitte wähle ein Datum.')
    })

    it('shows an error message from the parent', () => {
      const { wrapper } = mountInput({ errorMessage: 'Speichern fehlgeschlagen.' })

      expect(wrapper.get('[data-test="ui-date-input-error"]').text()).toBe('Speichern fehlgeschlagen.')
    })
  })
})
