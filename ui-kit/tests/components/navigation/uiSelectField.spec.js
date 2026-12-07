import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { UiSelectField } from '../../../src/components/navigation/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.body.querySelector(selector)

const muscles = [
  { value: 'chest', label: 'Brust', meta: '24 Übungen' },
  { value: 'back', label: 'Rücken', meta: '31 Übungen' },
  { value: 'legs', label: 'Beine', meta: '27 Übungen' }
]

const equipment = [
  { value: 'barbell', label: 'Langhantel' },
  { value: 'bench', label: 'Flachbank' },
  { value: 'cable', label: 'Kabelzug' }
]

const mountField = (props = {}) => {
  const mounted = mountWithQuasar(UiSelectField, {
    attachTo: document.body,
    props: {
      modelValue: 'chest',
      label: 'Muskelgruppe',
      options: muscles,
      sheetTitle: 'Muskelgruppe wählen',
      closeLabel: 'Schließen',
      emptyText: 'Keine Treffer',
      'onUpdate:modelValue': value => mounted.wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return mounted.wrapper
}

const mountMultiple = (props = {}) => mountField({
  modelValue: ['barbell', 'bench'],
  label: 'Geräte',
  options: equipment,
  multiple: true,
  sheetTitle: 'Geräte wählen',
  removeLabel: 'Entfernen',
  addLabel: 'Hinzufügen',
  ...props
})

const sheet = () => query('[data-test="ui-select-field-sheet"]')
const option = value => query(`[data-test="ui-select-field-option-${value}"]`)
const optionLabels = () => Array.from(document.body.querySelectorAll('[data-test="ui-select-field-sheet"] .ui-list-row__label')).map(label => label.textContent)
const isChecked = value => query(`[data-test="ui-select-field-option-${value}-check"]`).classList.contains('ui-select-field__check--visible')

const openSingle = async (wrapper) => {
  await wrapper.get('[data-test="ui-select-field"]').trigger('click')
  await vi.waitFor(() => expect(sheet()).not.toBe(null))
}

const openMultiple = async (wrapper) => {
  await wrapper.get('[data-test="ui-select-field-add"]').trigger('click')
  await vi.waitFor(() => expect(sheet()).not.toBe(null))
}

const closeSheet = async () => {
  query('[data-test="ui-select-field-sheet-close"]').click()
  await vi.waitFor(() => expect(sheet()).toBe(null))
}

const typeSearch = async (text) => {
  const input = query('[data-test="ui-select-field-search"]')
  input.value = text
  input.dispatchEvent(new Event('input'))
  await flushPromises()
}

describe('UiSelectField', () => {
  describe('Single', () => {
    it('shows the label above and the selected option with a chevron', () => {
      const wrapper = mountField()

      expect(wrapper.get('.ui-field__label').text()).toBe('Muskelgruppe')
      expect(wrapper.get('[data-test="ui-select-field"]').element.value).toBe('Brust')
      expect(wrapper.find(`.${icons.form.dropdown}`).exists()).toBe(true)
    })

    it('shows an empty field without a value', () => {
      const wrapper = mountField({ modelValue: null })

      expect(wrapper.get('[data-test="ui-select-field"]').element.value).toBe('')
    })

    it('opens a sheet with all options, meta values and only the selected one checked', async () => {
      const wrapper = mountField()

      await openSingle(wrapper)

      expect(query('[data-test="ui-select-field-sheet-title"]').textContent.trim()).toBe('Muskelgruppe wählen')
      expect(optionLabels()).toEqual(['Brust', 'Rücken', 'Beine'])
      expect(query('[data-test="ui-select-field-option-back-value"]').textContent).toBe('31 Übungen')
      expect(isChecked('chest')).toBe(true)
      expect(isChecked('back')).toBe(false)
      expect(option('chest').classList).toContain('ui-select-field__option--selected')
      expect(option('chest').classList).not.toContain('ui-list-row--selected')
      const listbox = query('[data-test="ui-select-field-options"]')
      expect(listbox.getAttribute('role')).toBe('listbox')
      expect(listbox.getAttribute('aria-label')).toBe('Muskelgruppe wählen')
      expect(listbox.hasAttribute('aria-multiselectable')).toBe(false)
      expect(option('chest').getAttribute('role')).toBe('option')
      expect(option('chest').getAttribute('aria-selected')).toBe('true')
      expect(option('back').getAttribute('aria-selected')).toBe('false')
      expect(query('[data-test="ui-select-field-search"]')).toBe(null)
    })

    it('opens with a tap on the arrow', async () => {
      const wrapper = mountField()

      await wrapper.get('[data-test="ui-select-field-arrow"]').trigger('click')

      await vi.waitFor(() => expect(sheet()).not.toBe(null))
    })

    it('opens on Enter', async () => {
      const wrapper = mountField()

      await wrapper.get('[data-test="ui-select-field"]').trigger('keydown', { key: 'Enter' })

      await vi.waitFor(() => expect(sheet()).not.toBe(null))
    })

    it('selects an option, commits and closes the sheet', async () => {
      const wrapper = mountField()
      await openSingle(wrapper)

      option('legs').click()

      await vi.waitFor(() => expect(sheet()).toBe(null))
      expect(wrapper.emitted('update:modelValue')).toEqual([['legs']])
      expect(wrapper.emitted('commit')).toHaveLength(1)
      expect(wrapper.get('[data-test="ui-select-field"]').element.value).toBe('Beine')
    })

    it('closes without events when the selected option is picked again', async () => {
      const wrapper = mountField()
      await openSingle(wrapper)

      option('chest').click()

      await vi.waitFor(() => expect(sheet()).toBe(null))
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('closes without events with the close button', async () => {
      const wrapper = mountField()
      await openSingle(wrapper)

      await closeSheet()

      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('neither opens nor emits while disabled', async () => {
      const wrapper = mountField({ disable: true })

      await wrapper.get('[data-test="ui-select-field"]').trigger('click')
      await wrapper.get('[data-test="ui-select-field-arrow"]').trigger('click')
      await flushPromises()

      expect(sheet()).toBe(null)
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('shows a spinner instead of the arrow while pending', () => {
      const wrapper = mountField({ pending: true })

      expect(wrapper.find('.q-spinner').exists()).toBe(true)
      expect(wrapper.find('[data-test="ui-select-field-arrow"]').exists()).toBe(false)
    })

    it('shows an error message from the parent', () => {
      const wrapper = mountField({ errorMessage: 'Speichern fehlgeschlagen.' })

      expect(wrapper.get('[data-test="ui-select-field-error"]').text()).toBe('Speichern fehlgeschlagen.')
    })
  })

  describe('Search', () => {
    it('filters the options case-insensitively on the label', async () => {
      const wrapper = mountField({ searchable: true, searchPlaceholder: 'Muskelgruppe suchen' })
      await openSingle(wrapper)

      const search = query('[data-test="ui-select-field-search"]')
      expect(search.getAttribute('placeholder')).toBe('Muskelgruppe suchen')
      expect(search.getAttribute('aria-label')).toBe('Muskelgruppe suchen')

      await typeSearch('RÜ')

      expect(optionLabels()).toEqual(['Rücken'])
    })

    it('shows the empty text without matches', async () => {
      const wrapper = mountField({ searchable: true, searchPlaceholder: 'Muskelgruppe suchen' })
      await openSingle(wrapper)

      await typeSearch('Waden')

      expect(optionLabels()).toEqual([])
      expect(query('[data-test="ui-select-field-empty"]').textContent.trim()).toBe('Keine Treffer')
    })

    it('starts with an empty search on every opening', async () => {
      const wrapper = mountField({ searchable: true, searchPlaceholder: 'Muskelgruppe suchen' })
      await openSingle(wrapper)
      await typeSearch('Brust')
      await closeSheet()

      await openSingle(wrapper)

      expect(query('[data-test="ui-select-field-search"]').value).toBe('')
      expect(optionLabels()).toHaveLength(3)
    })
  })

  describe('Multiple', () => {
    it('shows the selected options as chips and an add chip', () => {
      const wrapper = mountMultiple()

      const chips = wrapper.findAll('.ui-filter-chip')
      expect(chips.map(chip => chip.text())).toEqual(['Langhantel', 'Flachbank'])
      expect(wrapper.get('[data-test="ui-select-field-chip-bench-remove"]').attributes('aria-label')).toBe('Entfernen')
      const add = wrapper.get('[data-test="ui-select-field-add"]')
      expect(add.text()).toBe('Hinzufügen')
      expect(add.find(`.${icons.action.add}`).exists()).toBe(true)
      expect(wrapper.get('.ui-field__label').attributes('for')).toBe(add.attributes('id'))
      expect(wrapper.find('[data-test="ui-select-field-pending"]').exists()).toBe(false)
    })

    it('shows a spinner next to the chips while pending', () => {
      const wrapper = mountMultiple({ pending: true })

      expect(wrapper.get('[data-test="ui-select-field-pending"]').classes()).toContain('q-spinner')
    })

    it('removes a chip and commits', async () => {
      const wrapper = mountMultiple()

      await wrapper.get('[data-test="ui-select-field-chip-barbell-remove"]').trigger('click')

      expect(wrapper.emitted('update:modelValue')).toEqual([[['bench']]])
      expect(wrapper.emitted('commit')).toHaveLength(1)
      expect(wrapper.findAll('.ui-filter-chip')).toHaveLength(1)
    })

    it('toggles options in the open sheet and commits once on close', async () => {
      const wrapper = mountMultiple()
      await openMultiple(wrapper)
      expect(isChecked('barbell')).toBe(true)
      expect(isChecked('cable')).toBe(false)
      expect(query('[data-test="ui-select-field-options"]').getAttribute('aria-multiselectable')).toBe('true')
      expect(option('barbell').getAttribute('aria-selected')).toBe('true')

      option('cable').click()
      await flushPromises()
      option('barbell').click()
      await flushPromises()

      expect(sheet()).not.toBe(null)
      expect(isChecked('cable')).toBe(true)
      expect(isChecked('barbell')).toBe(false)
      expect(wrapper.emitted('update:modelValue')).toEqual([[['barbell', 'bench', 'cable']], [['bench', 'cable']]])
      expect(wrapper.emitted('commit')).toBeUndefined()

      await closeSheet()

      expect(wrapper.emitted('commit')).toHaveLength(1)
      expect(wrapper.findAll('.ui-filter-chip').map(chip => chip.text())).toEqual(['Flachbank', 'Kabelzug'])
    })

    it('does not commit when the toggles end at the starting value', async () => {
      const wrapper = mountMultiple()
      await openMultiple(wrapper)

      option('cable').click()
      await flushPromises()
      option('cable').click()
      await flushPromises()
      await closeSheet()

      expect(wrapper.emitted('update:modelValue')).toHaveLength(2)
      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('neither opens nor removes while disabled', async () => {
      const wrapper = mountMultiple({ disable: true })

      await wrapper.get('[data-test="ui-select-field-add"]').trigger('click')
      await wrapper.get('[data-test="ui-select-field-chip-bench-remove"]').trigger('click')
      await flushPromises()

      expect(wrapper.get('[data-test="ui-select-field-add"]').attributes('disabled')).toBeDefined()
      expect(sheet()).toBe(null)
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()
    })
  })

  describe('Attributes', () => {
    it.each(['field', 'row'])('passes class and aria attributes to the visible %s', (appearance) => {
      const wrapper = mountField({ appearance, class: 'extra', 'aria-describedby': 'hint' })
      const root = wrapper.find('.ui-select-field')

      expect(root.classes()).toContain('extra')
      expect(root.attributes('aria-describedby')).toBe('hint')
    })
  })

  describe('Row appearance', () => {
    const row = wrapper => wrapper.get('[data-test="ui-select-field"]')

    it('shows icon, label and the chosen value as a list row with chevron', () => {
      const wrapper = mountField({ appearance: 'row', icon: icons.tracker.category })

      expect(row(wrapper).classes()).toContain('ui-list-row')
      expect(wrapper.find('.ui-field__label').exists()).toBe(false)
      expect(wrapper.find(`.ui-list-row__icon .${icons.tracker.category}`).exists()).toBe(true)
      expect(wrapper.get('[data-test="ui-select-field-label"]').text()).toBe('Muskelgruppe')
      expect(wrapper.get('[data-test="ui-select-field-value"]').text()).toBe('Brust')
      expect(wrapper.find('[data-test="ui-select-field-chevron"]').exists()).toBe(true)
    })

    it('selects an option, commits and closes the sheet', async () => {
      const wrapper = mountField({ appearance: 'row' })
      await row(wrapper).trigger('click')
      await vi.waitFor(() => expect(sheet()).not.toBe(null))

      option('back').click()

      await vi.waitFor(() => expect(sheet()).toBe(null))
      expect(wrapper.emitted('update:modelValue')).toEqual([['back']])
      expect(wrapper.emitted('commit')).toHaveLength(1)
      expect(wrapper.get('[data-test="ui-select-field-value"]').text()).toBe('Rücken')
    })

    it('shows the chosen values of a multi select and commits once on close', async () => {
      const wrapper = mountMultiple({ appearance: 'row' })
      expect(wrapper.get('[data-test="ui-select-field-value"]').text()).toBe('Langhantel, Flachbank')
      expect(wrapper.find('.ui-filter-chip').exists()).toBe(false)

      await row(wrapper).trigger('click')
      await vi.waitFor(() => expect(sheet()).not.toBe(null))
      option('cable').click()
      await flushPromises()

      expect(wrapper.emitted('commit')).toBeUndefined()

      await closeSheet()

      expect(wrapper.emitted('commit')).toHaveLength(1)
      expect(wrapper.get('[data-test="ui-select-field-value"]').text()).toBe('Langhantel, Flachbank, Kabelzug')
    })

    it('shows a spinner instead of the value while pending', () => {
      const wrapper = mountField({ appearance: 'row', pending: true })

      expect(wrapper.find('[data-test="ui-select-field-pending"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="ui-select-field-value"]').exists()).toBe(false)
    })

    it('shows an error message as second line', () => {
      const wrapper = mountField({ appearance: 'row', errorMessage: 'Speichern fehlgeschlagen.' })

      expect(row(wrapper).classes()).toContain('ui-select-field--error')
      expect(wrapper.get('[data-test="ui-select-field-description"]').text()).toBe('Speichern fehlgeschlagen.')
    })

    it('does not open while disabled', async () => {
      const wrapper = mountField({ appearance: 'row', disable: true })

      await row(wrapper).trigger('click')
      await flushPromises()

      expect(sheet()).toBe(null)
    })
  })
})
