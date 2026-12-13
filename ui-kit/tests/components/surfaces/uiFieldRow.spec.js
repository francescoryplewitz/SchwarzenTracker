import { describe, expect, it, vi } from 'vitest'
import { defineComponent } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { UiFieldRow, UiListGroup } from '../../../src/components/surfaces/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.body.querySelector(selector)
const sheet = () => query('[data-test="ui-field-row-sheet"]')

// Host page like the exercise detail: the input commits and closes the sheet through the slot
const Host = defineComponent({
  name: 'FieldRowHost',
  components: { UiFieldRow, UiListGroup },
  setup () {
    return { icons }
  },
  template: `
    <ui-list-group>
      <ui-field-row label="Name" :icon="icons.action.edit" value="Bankdrücken" editable sheet-title="Name ändern" close-label="Schließen">
        <template #default="{ close }">
          <button data-test="host-commit" @click="close">Speichern</button>
        </template>
      </ui-field-row>
      <ui-field-row label="Kategorie" value="Verbund" test-id="category" />
    </ui-list-group>
  `
})

const mountRow = (props = {}, slots = {}) => mountWithQuasar(UiFieldRow, {
  attachTo: document.body,
  props: { label: 'Name', value: 'Bankdrücken', ...props },
  slots
}).wrapper

const mountEditable = (props = {}) => mountRow(
  { icon: icons.action.edit, editable: true, sheetTitle: 'Name ändern', closeLabel: 'Schließen', ...props },
  { default: '<template #default="{ close }"><button data-test="slot-close" @click="close">Fertig</button></template>' }
)

describe('UiFieldRow', () => {
  describe('Display only', () => {
    it('shows label and value without chevron and is no button', async () => {
      const wrapper = mountRow({ icon: icons.tracker.category })

      expect(wrapper.find('[data-test="ui-field-row-label"]').text()).toBe('Name')
      expect(wrapper.find('[data-test="ui-field-row-value"]').text()).toBe('Bankdrücken')
      expect(wrapper.find(`.ui-list-row__icon .${icons.tracker.category}`).exists()).toBe(true)
      expect(wrapper.find('[data-test="ui-field-row-chevron"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="ui-field-row"]').attributes('role')).toBeUndefined()

      await wrapper.find('[data-test="ui-field-row"]').trigger('click')

      expect(sheet()).toBe(null)
    })

    it('dims the value when muted', () => {
      expect(mountRow().find('[data-test="ui-field-row-value"]').classes()).not.toContain('ui-list-row__value--muted')

      const wrapper = mountRow({ value: 'Standard · 1:30', muted: true })

      expect(wrapper.find('[data-test="ui-field-row-value"]').classes()).toContain('ui-list-row__value--muted')
      expect(wrapper.find('[data-test="ui-field-row-value"]').text()).toBe('Standard · 1:30')
    })
  })

  describe('Description', () => {
    it('shows the description as second line and passes wrap on', () => {
      const description = 'Zwei Oberkörper-Tage im Wechsel: A schwer, B mit mehr Wiederholungen.'
      const wrapper = mountEditable({ label: 'Beschreibung', value: undefined, description, wrap: true })

      expect(wrapper.find('[data-test="ui-field-row-label"]').text()).toBe('Beschreibung')
      expect(wrapper.find('[data-test="ui-field-row-description"]').text()).toBe(description)
      expect(wrapper.find('[data-test="ui-field-row-description"]').classes()).toContain('ui-list-row__description--wrap')
      expect(wrapper.find('[data-test="ui-field-row-value"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="ui-field-row-chevron"]').exists()).toBe(true)
    })

    it('renders no description without one', () => {
      expect(mountRow().find('[data-test="ui-field-row-description"]').exists()).toBe(false)
    })
  })

  describe('Editable', () => {
    it('shows a chevron and opens the sheet with title and slot on tap', async () => {
      const wrapper = mountEditable()

      expect(wrapper.find('[data-test="ui-field-row-chevron"]').exists()).toBe(true)
      expect(wrapper.find('[data-test="ui-field-row"]').attributes('role')).toBe('button')

      await wrapper.find('[data-test="ui-field-row"]').trigger('click')
      await vi.waitFor(() => expect(sheet()).not.toBe(null))

      expect(query('[data-test="ui-field-row-sheet-title"]').textContent.trim()).toBe('Name ändern')
      expect(query('[data-test="ui-field-row-sheet-close"]').getAttribute('aria-label')).toBe('Schließen')
      expect(query('[data-test="slot-close"]')).not.toBe(null)
    })

    it.each(['ui-field-row-sheet-close', 'slot-close'])('closes through %s', async (testId) => {
      const wrapper = mountEditable()
      await wrapper.find('[data-test="ui-field-row"]').trigger('click')
      await vi.waitFor(() => expect(sheet()).not.toBe(null))

      query(`[data-test="${testId}"]`).click()

      await vi.waitFor(() => expect(sheet()).toBe(null))
    })

    it.each(['ui-field-row-sheet-close', 'slot-close'])('stays open on %s while beforeClose resolves false', async (testId) => {
      const beforeClose = vi.fn().mockResolvedValue(false)
      const wrapper = mountEditable({ beforeClose })
      await wrapper.find('[data-test="ui-field-row"]').trigger('click')
      await vi.waitFor(() => expect(sheet()).not.toBe(null))

      query(`[data-test="${testId}"]`).click()

      await flushPromises()

      expect(beforeClose).toHaveBeenCalledOnce()
      expect(sheet()).not.toBe(null)
    })

    it('closes from the slot of a page and keeps the rows in the group', async () => {
      const { wrapper } = mountWithQuasar(Host, { attachTo: document.body })
      const rows = wrapper.findAll('.ui-list-group__rows > .ui-list-row')

      // Both rows stay direct children of the group, so the separator applies
      expect(rows).toHaveLength(2)

      await rows[0].trigger('click')
      await vi.waitFor(() => expect(sheet()).not.toBe(null))

      query('[data-test="host-commit"]').click()

      await vi.waitFor(() => expect(sheet()).toBe(null))
    })
  })
})
