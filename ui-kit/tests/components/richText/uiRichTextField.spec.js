import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import { UiRichTextField } from '../../../src/richText/index.js'
import './proseMirrorDom.js'

const toolbarLabels = {
  toolbar: 'Formatierung',
  bold: 'Fett',
  italic: 'Kursiv',
  heading: 'Überschrift',
  bulletList: 'Aufzählung',
  orderedList: 'Nummerierung',
  link: 'Link',
  unlink: 'Link entfernen',
  linkUrl: 'Link-Adresse',
  linkApply: 'Link übernehmen',
  table: 'Tabelle einfügen',
  tableMenu: 'Tabelle bearbeiten',
  addRow: 'Zeile hinzufügen',
  addColumn: 'Spalte hinzufügen',
  deleteRow: 'Zeile löschen',
  deleteColumn: 'Spalte löschen',
  deleteTable: 'Tabelle löschen'
}

// Mounts with a live v-model so the editor sees its own emitted HTML like in a real form
const mountField = async (props = {}) => {
  const { wrapper } = mountWithQuasar(UiRichTextField, {
    attachTo: document.body,
    props: {
      modelValue: '<p>Text</p>',
      label: 'Notiz',
      toolbarLabels,
      'onUpdate:modelValue': value => wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  await flushPromises()
  return wrapper
}

const byTest = (wrapper, name) => wrapper.find(`[data-test="ui-rich-text-field-${name}"]`)

const content = wrapper => byTest(wrapper, 'content').element

const settle = async () => {
  await new Promise(resolve => setTimeout(resolve))
  await flushPromises()
}

// Types like a user: ProseMirror reads the changed DOM text through its mutation observer
const typeText = async (wrapper, text) => {
  content(wrapper).focus()
  content(wrapper).querySelector('p').firstChild.data = text
  await settle()
}

// Mod-a is ProseMirror's select-all shortcut (Ctrl outside macOS)
const selectAll = async (wrapper) => {
  content(wrapper).focus()
  content(wrapper).dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true }))
  await flushPromises()
}

const blurEditor = async (wrapper) => {
  content(wrapper).blur()
  await flushPromises()
}

const press = async (wrapper, name) => {
  await byTest(wrapper, name).trigger('click')
  await flushPromises()
}

const lastValue = (wrapper) => {
  const emissions = wrapper.emitted('update:modelValue')
  return emissions[emissions.length - 1][0]
}

const cellCount = html => (html.match(/<t[hd][\s>]/g) ?? []).length

describe('UiRichTextField', () => {
  describe('rendering', () => {
    it('renders label, content and the labelled toolbar', async () => {
      const wrapper = await mountField()

      expect(wrapper.get('label.ui-field__label').text()).toBe('Notiz')
      expect(content(wrapper).innerHTML).toBe('<p>Text</p>')
      const labelId = content(wrapper).getAttribute('aria-labelledby')
      expect(wrapper.get(`#${labelId}`).text()).toBe('Notiz')
      expect(content(wrapper).getAttribute('contenteditable')).toBe('true')
      expect(wrapper.get('[role="toolbar"]').attributes('aria-label')).toBe('Formatierung')
      for (const key of ['bold', 'italic', 'heading', 'bulletList', 'orderedList', 'link', 'table']) {
        expect(byTest(wrapper, key).attributes('aria-label')).toBe(toolbarLabels[key])
      }
      expect(byTest(wrapper, 'link-url').exists()).toBe(false)
      expect(byTest(wrapper, 'addRow').exists()).toBe(false)
    })

    it('shows the placeholder while the content is empty', async () => {
      const wrapper = await mountField({ modelValue: '', placeholder: 'Schreib etwas' })

      expect(content(wrapper).querySelector('p').dataset.placeholder).toBe('Schreib etwas')
    })

    it('shows a spinner and marks the field busy while saving', async () => {
      const wrapper = await mountField()
      const control = wrapper.get('.ui-rich-text-field__control')

      expect(byTest(wrapper, 'pending').exists()).toBe(false)
      expect(control.attributes('aria-busy')).toBe('false')

      await wrapper.setProps({ pending: true })

      expect(byTest(wrapper, 'pending').exists()).toBe(true)
      expect(control.attributes('aria-busy')).toBe('true')
    })

    it('shows the error message below the editor', async () => {
      const wrapper = await mountField({ errorMessage: 'Bitte gib eine Notiz ein.' })

      expect(byTest(wrapper, 'error').text()).toBe('Bitte gib eine Notiz ein.')
      expect(wrapper.classes()).toContain('ui-field--error')
    })
  })

  describe('commit rules', () => {
    it('emits the HTML while typing and commits on blur after a change', async () => {
      const wrapper = await mountField()

      await typeText(wrapper, 'Text neu')

      expect(wrapper.emitted('update:modelValue')).toEqual([['<p>Text neu</p>']])
      expect(wrapper.emitted('commit')).toBeUndefined()

      await blurEditor(wrapper)

      expect(wrapper.emitted('commit')).toHaveLength(1)
    })

    it('does not commit on blur without a change', async () => {
      const wrapper = await mountField()

      content(wrapper).focus()
      await blurEditor(wrapper)

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('emits an empty string when the content is cleared', async () => {
      const wrapper = await mountField()

      await typeText(wrapper, '')

      expect(lastValue(wrapper)).toBe('')
    })

    it('shows a new model value from outside without emitting', async () => {
      const wrapper = await mountField()

      await wrapper.setProps({ modelValue: '<p>Vom Server</p>' })

      expect(content(wrapper).innerHTML).toBe('<p>Vom Server</p>')
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('shows a typed value again when the model returns to it from outside', async () => {
      const wrapper = await mountField()

      await typeText(wrapper, 'Getippt')
      await wrapper.setProps({ modelValue: '<p>Vom Server</p>' })
      await wrapper.setProps({ modelValue: '<p>Getippt</p>' })

      expect(content(wrapper).innerHTML).toBe('<p>Getippt</p>')
    })

    it('keeps level 3 as the only heading', async () => {
      const wrapper = await mountField({ modelValue: '<h1>Titel</h1><h3>Plan</h3>' })

      expect(content(wrapper).innerHTML).toBe('<p>Titel</p><h3>Plan</h3>')
    })
  })

  describe('toolbar', () => {
    const expectToggle = async (wrapper, key, html) => {
      await press(wrapper, key)

      expect(lastValue(wrapper)).toContain(html)
      expect(byTest(wrapper, key).attributes('aria-pressed')).toBe('true')

      await press(wrapper, key)

      expect(lastValue(wrapper)).toMatch(/^<p>Text<\/p>/)
      expect(byTest(wrapper, key).attributes('aria-pressed')).toBe('false')
    }

    it.each([
      ['bold', '<p><strong>Text</strong></p>'],
      ['italic', '<p><em>Text</em></p>']
    ])('toggles %s on the selected text', async (key, html) => {
      const wrapper = await mountField()

      await selectAll(wrapper)
      await expectToggle(wrapper, key, html)
    })

    it.each([
      ['heading', '<h3>Text</h3>'],
      ['bulletList', '<ul><li><p>Text</p></li></ul>'],
      ['orderedList', '<ol><li><p>Text</p></li></ol>']
    ])('toggles %s on the block at the caret', async (key, html) => {
      const wrapper = await mountField()

      content(wrapper).focus()
      await expectToggle(wrapper, key, html)
    })
  })

  describe('links', () => {
    const linkedText = '<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">Text</a></p>'

    it('sets a link on the selection with Enter', async () => {
      const wrapper = await mountField()

      await selectAll(wrapper)
      await press(wrapper, 'link')
      const input = byTest(wrapper, 'link-url')

      expect(input.attributes('aria-label')).toBe('Link-Adresse')
      expect(document.activeElement).toBe(input.element)
      expect(byTest(wrapper, 'unlink').exists()).toBe(false)

      await input.setValue(' https://example.com ')
      await input.trigger('keydown', { key: 'Enter' })
      await flushPromises()

      expect(lastValue(wrapper)).toBe(linkedText)
      expect(byTest(wrapper, 'link-url').exists()).toBe(false)
      expect(byTest(wrapper, 'link').attributes('aria-pressed')).toBe('true')
    })

    const applyAddress = async (wrapper, address) => {
      await press(wrapper, 'link')
      await byTest(wrapper, 'link-url').setValue(address)
      await press(wrapper, 'link-apply')
    }

    it.each([
      ['www.example.com', 'https://www.example.com'],
      ['example.com/pausen', 'https://example.com/pausen'],
      ['mailto:trainer@example.com', 'mailto:trainer@example.com'],
      ['tel:+49301234', 'tel:+49301234']
    ])('stores the address %s as %s', async (address, href) => {
      const wrapper = await mountField()

      await selectAll(wrapper)
      await applyAddress(wrapper, address)

      expect(lastValue(wrapper)).toContain(`href="${href}">Text</a>`)
    })

    it('keeps the link row open and the text unchanged for a rejected address', async () => {
      const wrapper = await mountField()

      await selectAll(wrapper)
      await applyAddress(wrapper, 'javascript:alert(1)')

      expect(byTest(wrapper, 'link-url').exists()).toBe(true)
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })

    it('inserts the address as linked text when nothing is selected', async () => {
      const wrapper = await mountField({ modelValue: '' })

      content(wrapper).focus()
      await applyAddress(wrapper, 'example.com')

      expect(lastValue(wrapper)).toBe('<p><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">https://example.com</a></p>')
      expect(byTest(wrapper, 'link-url').exists()).toBe(false)
    })

    it('removes a link with the unlink button', async () => {
      const wrapper = await mountField({ modelValue: linkedText })

      await selectAll(wrapper)
      await press(wrapper, 'link')

      expect(byTest(wrapper, 'link-url').element.value).toBe('https://example.com')

      await press(wrapper, 'unlink')

      expect(lastValue(wrapper)).toBe('<p>Text</p>')
      expect(byTest(wrapper, 'link-url').exists()).toBe(false)
    })

    it('removes a link when an empty address is applied', async () => {
      const wrapper = await mountField({ modelValue: linkedText })

      await selectAll(wrapper)
      await press(wrapper, 'link')
      await byTest(wrapper, 'link-url').setValue('')
      await press(wrapper, 'link-apply')

      expect(lastValue(wrapper)).toBe('<p>Text</p>')
    })

    it('closes the link row with Escape or the link button without changes', async () => {
      const wrapper = await mountField()

      await press(wrapper, 'link')
      await byTest(wrapper, 'link-url').trigger('keydown', { key: 'Escape' })

      expect(byTest(wrapper, 'link-url').exists()).toBe(false)

      await press(wrapper, 'link')
      await press(wrapper, 'link')

      expect(byTest(wrapper, 'link-url').exists()).toBe(false)
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })
  })

  describe('tables', () => {
    it('inserts a table with header row and edits it through the table menu', async () => {
      const wrapper = await mountField()

      content(wrapper).focus()
      await press(wrapper, 'table')

      expect(cellCount(lastValue(wrapper))).toBe(9)
      expect(lastValue(wrapper).match(/<th[\s>]/g)).toHaveLength(3)
      expect(wrapper.get('.ui-rich-text-table-menu').attributes('aria-label')).toBe('Tabelle bearbeiten')

      const steps = [['addRow', 12], ['addColumn', 16], ['deleteRow', 12], ['deleteColumn', 9]]
      for (const [key, cells] of steps) {
        expect(byTest(wrapper, key).attributes('aria-label')).toBe(toolbarLabels[key])
        await press(wrapper, key)
        expect(cellCount(lastValue(wrapper))).toBe(cells)
      }

      await press(wrapper, 'deleteTable')

      expect(lastValue(wrapper)).not.toContain('<table')
      expect(byTest(wrapper, 'addRow').exists()).toBe(false)
    })
  })

  describe('focus', () => {
    const expectMousedownPrevented = (wrapper, names) => {
      for (const name of names) {
        const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
        byTest(wrapper, name).element.dispatchEvent(event)
        expect(event.defaultPrevented).toBe(true)
      }
    }

    it('keeps the editor selection when toolbar, link and table buttons are pressed', async () => {
      const wrapper = await mountField({ modelValue: '<p><a href="https://example.com">Text</a></p>' })

      await selectAll(wrapper)
      await press(wrapper, 'link')
      expectMousedownPrevented(wrapper, ['bold', 'unlink', 'link-apply'])

      await press(wrapper, 'link')
      await press(wrapper, 'table')
      expectMousedownPrevented(wrapper, ['addRow'])
    })
  })

  describe('disable', () => {
    it('is read-only and emits nothing while disabled', async () => {
      const wrapper = await mountField({ disable: true })

      expect(content(wrapper).getAttribute('contenteditable')).toBe('false')
      expect(byTest(wrapper, 'bold').attributes('disabled')).toBeDefined()

      await press(wrapper, 'bold')
      content(wrapper).focus()
      await blurEditor(wrapper)

      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
      expect(wrapper.emitted('commit')).toBeUndefined()
    })

    it('hides the link row when disabled and becomes editable again when enabled', async () => {
      const wrapper = await mountField()

      await press(wrapper, 'link')
      await wrapper.setProps({ disable: true })

      expect(byTest(wrapper, 'link-url').exists()).toBe(false)
      expect(content(wrapper).getAttribute('contenteditable')).toBe('false')

      await wrapper.setProps({ disable: false })

      expect(content(wrapper).getAttribute('contenteditable')).toBe('true')
      expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    })
  })
})
