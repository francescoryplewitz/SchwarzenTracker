import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { h, nextTick } from 'vue'
import { UiDataTable, UiDataTableActions, defineColumns } from '../../../src/components/data/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

// The layout follows the measured container width (ResizeObserver) and load-more follows the
// sentinel visibility (IntersectionObserver); both observers are replaced by controllable fakes.
let resizeCallbacks
let intersectionCallbacks
let disconnected

class FakeResizeObserver {
  constructor (callback) { resizeCallbacks.push(callback) }
  observe () {}
  disconnect () { disconnected.push('resize') }
}

class FakeIntersectionObserver {
  constructor (callback) { intersectionCallbacks.push(callback) }

  observe () {}
  disconnect () { disconnected.push('intersection') }
}

const setWidth = async (width) => {
  resizeCallbacks.forEach(callback => callback([{ contentRect: { width } }]))
  await nextTick()
}

const setEndVisible = async (isIntersecting) => {
  intersectionCallbacks.forEach(callback => callback([{ isIntersecting }]))
  await nextTick()
}

const columns = defineColumns([
  { name: 'date', label: 'Datum', format: date => date.split('-').reverse().join('.'), sortable: true, secondary: true },
  { name: 'plan', label: 'Plan', sortable: true, primary: true },
  { name: 'volume', label: 'Volumen', format: kg => `${kg} kg`, sortable: true, align: 'right' },
  { name: 'status', label: 'Status' }
])

const rows = [
  { id: 1, date: '2026-12-01', plan: 'Push Day A', volume: 4200, status: 'Fertig' },
  { id: 2, date: '2026-11-29', plan: 'Beine', volume: null, status: 'Abgebrochen' }
]

const sortProps = { sortLabel: 'Sortieren', sortSheetTitle: 'Sortieren nach', closeLabel: 'Schließen' }

const mountTable = ({ props = {}, slots = {} } = {}) => mountWithQuasar(UiDataTable, {
  attachTo: document.body,
  props: { rows, columns, emptyTitle: 'Noch keine Trainings', ...sortProps, ...props },
  slots
}).wrapper

const actionsSlot = ({ row }) => h(UiDataTableActions, {
  row,
  label: 'Weitere Aktionen',
  actions: [{ key: 'delete', label: 'Löschen', icon: icons.action.delete, tone: 'negative' }],
  testId: `actions-${row.id}`
})

const text = (wrapper, test) => wrapper.find(`[data-test="${test}"]`).text()

const line = (wrapper, test) => {
  const element = wrapper.find(`[data-test="${test}"]`)
  return [element.find('dt').text(), element.find('dd').text()]
}

beforeEach(() => {
  resizeCallbacks = []
  intersectionCallbacks = []
  disconnected = []
  vi.stubGlobal('ResizeObserver', FakeResizeObserver)
  vi.stubGlobal('IntersectionObserver', FakeIntersectionObserver)
})

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('UiDataTable', () => {
  describe('Layout', () => {
    it('renders cards before the first measurement and below 600px', async () => {
      const wrapper = mountTable()

      expect(wrapper.find('[data-test="ui-data-table-cards"]').exists()).toBe(true)
      await setWidth(599)

      expect(wrapper.find('[data-test="ui-data-table-table"]').exists()).toBe(false)
      expect(text(wrapper, 'ui-data-table-card-1-title')).toBe('Push Day A')
      expect(text(wrapper, 'ui-data-table-card-1-subtitle')).toBe('01.12.2026')
      expect(line(wrapper, 'ui-data-table-card-1-line-volume')).toEqual(['Volumen', '4200 kg'])
      expect(line(wrapper, 'ui-data-table-card-2-line-volume')).toEqual(['Volumen', '–'])
      expect(wrapper.find('[data-test="ui-data-table-card-1-line-plan"]').exists()).toBe(false)
    })

    it('renders a table with eyebrow headers from 600px', async () => {
      const wrapper = mountTable({ props: { sortBy: { name: 'date', descending: true } } })

      await setWidth(600)

      expect(wrapper.find('[data-test="ui-data-table-cards"]').exists()).toBe(false)
      expect(wrapper.findAll('thead th').map(head => head.text())).toEqual(['Datum', 'Plan', 'Volumen', 'Status'])
      expect(wrapper.find('[data-test="ui-data-table-head-date"]').attributes('aria-sort')).toBe('descending')
      expect(wrapper.find('[data-test="ui-data-table-head-plan"]').attributes('aria-sort')).toBeUndefined()
      expect(text(wrapper, 'ui-data-table-cell-1-date')).toBe('01.12.2026')
      expect(text(wrapper, 'ui-data-table-cell-2-volume')).toBe('–')
      expect(wrapper.find('[data-test="ui-data-table-cell-1-volume"]').classes()).toContain('ui-data-table__cell--right')
      expect(wrapper.find('[data-test="ui-data-table-cell-1-plan"]').classes()).toContain('ui-data-table__cell--primary')
    })

    it('renders cell slots in both layouts', async () => {
      const wrapper = mountTable({
        props: { testId: 'history' },
        slots: { 'cell-status': ({ value, row }) => h('em', { 'data-test': `badge-${row.id}` }, value) }
      })

      expect(line(wrapper, 'history-card-1-line-status')).toEqual(['Status', 'Fertig'])
      expect(wrapper.find('[data-test="history-card-1"] [data-test="badge-1"]').exists()).toBe(true)
      await setWidth(800)
      expect(wrapper.find('[data-test="history-cell-2-status"] [data-test="badge-2"]').text()).toBe('Abgebrochen')
    })

    it('disconnects both observers on unmount', () => {
      const wrapper = mountTable()

      wrapper.unmount()

      expect(disconnected).toEqual(['resize', 'intersection'])
    })
  })

  describe('Sorting', () => {
    it('emits the next sort from header clicks; only sortable columns are buttons', async () => {
      const wrapper = mountTable({ props: { sortBy: { name: 'date', descending: true } } })
      await setWidth(800)

      const active = wrapper.find('[data-test="ui-data-table-sort-date"]')
      expect(active.classes()).toContain('ui-data-table__sort--active')
      expect(active.find('.q-icon').classes()).toContain(icons.data.sortDescending)
      await active.trigger('click')
      await wrapper.find('[data-test="ui-data-table-sort-plan"]').trigger('click')

      expect(wrapper.emitted('update:sortBy')).toEqual([
        [{ name: 'date', descending: false }],
        [{ name: 'plan', descending: false }]
      ])
      expect(wrapper.find('[data-test="ui-data-table-sort-status"]').exists()).toBe(false)
    })

    it('reflects the sort direction in aria-sort of the active header', async () => {
      const wrapper = mountTable({ props: { sortBy: { name: 'date', descending: true } } })
      await setWidth(800)
      const head = () => wrapper.find('[data-test="ui-data-table-head-date"]')

      expect(head().attributes('aria-sort')).toBe('descending')
      await wrapper.setProps({ sortBy: { name: 'date', descending: false } })
      expect(head().attributes('aria-sort')).toBe('ascending')
    })

    it('opens the sort sheet on cards and emits the chosen sort', async () => {
      const wrapper = mountTable({ props: { sortBy: { name: 'plan', descending: false } } })

      await wrapper.find('[data-test="ui-data-table-sort-button"]').trigger('click')
      await flushPromises()

      const sheet = document.body.querySelector('[data-test="ui-data-table-sort-sheet"]')
      expect(sheet.querySelector('[data-test="ui-data-table-sort-sheet-title"]').textContent).toContain('Sortieren nach')
      expect(sheet.querySelector('[data-test="ui-data-table-sort-sheet-option-status"]')).toBeNull()
      const direction = () => sheet.querySelector('[data-test="ui-data-table-sort-sheet-option-plan"] [data-test="ui-data-table-sort-sheet-direction"]')
      expect(direction().classList).toContain(icons.data.sortAscending)
      await wrapper.setProps({ sortBy: { name: 'plan', descending: true } })
      expect(direction().classList).toContain(icons.data.sortDescending)
      sheet.querySelector('[data-test="ui-data-table-sort-sheet-option-plan"]').click()
      sheet.querySelector('[data-test="ui-data-table-sort-sheet-option-volume"]').click()

      expect(wrapper.emitted('update:sortBy')).toEqual([
        [{ name: 'plan', descending: false }],
        [{ name: 'volume', descending: false }]
      ])
    })

    it('closes the sort sheet with the close button', async () => {
      const wrapper = mountTable()

      await wrapper.find('[data-test="ui-data-table-sort-button"]').trigger('click')
      await flushPromises()
      document.body.querySelector('[data-test="ui-data-table-sort-sheet-close"]').click()

      await vi.waitFor(() => expect(document.body.querySelector('[data-test="ui-data-table-sort-sheet"]')).toBeNull())
    })

    it('shows the sort icon on the sort button', () => {
      const wrapper = mountTable({ props: { sortBy: { name: 'plan', descending: true } } })

      const button = wrapper.find('[data-test="ui-data-table-sort-button"]')
      expect(button.text()).toContain('Sortieren')
      expect(button.find('.q-icon').classes()).toContain(icons.data.sort)
    })

    it('hides the sort button when no column is sortable', () => {
      const wrapper = mountTable({ props: { columns: defineColumns([{ name: 'plan', label: 'Plan', primary: true }]) } })

      expect(wrapper.find('[data-test="ui-data-table-sort-button"]').exists()).toBe(false)
    })
  })

  describe('Row click and actions', () => {
    it('calls row-click for table rows by click and Enter', async () => {
      const rowClick = vi.fn()
      const wrapper = mountTable({ props: { onRowClick: rowClick } })
      await setWidth(800)

      const row = wrapper.find('[data-test="ui-data-table-row-2"]')
      expect(row.attributes('tabindex')).toBe('0')
      await row.find('td').trigger('click')
      await row.trigger('keydown', { key: 'Enter' })

      expect(rowClick.mock.calls).toEqual([[rows[1]], [rows[1]]])
    })

    it('calls row-click for cards by click and Enter', async () => {
      const rowClick = vi.fn()
      const wrapper = mountTable({ props: { onRowClick: rowClick } })

      const card = wrapper.find('[data-test="ui-data-table-card-1"]')
      expect(card.classes()).toContain('ui-data-table-card--clickable')
      await card.find('dl').trigger('click')
      await card.trigger('keydown', { key: 'Enter' })

      expect(rowClick.mock.calls).toEqual([[rows[0]], [rows[0]]])
    })

    it('renders rows as not clickable without a row-click listener', async () => {
      const wrapper = mountTable()

      const card = wrapper.find('[data-test="ui-data-table-card-1"]')
      expect(card.classes()).not.toContain('ui-data-table-card--clickable')
      expect(card.attributes('tabindex')).toBeUndefined()
      await card.trigger('click')
      await setWidth(800)
      expect(wrapper.find('[data-test="ui-data-table-row-1"]').classes()).not.toContain('ui-data-table__row--clickable')
    })

    it('renders row actions in an extra column without triggering row-click', async () => {
      const rowClick = vi.fn()
      const wrapper = mountTable({ props: { onRowClick: rowClick, actionsLabel: 'Aktionen' }, slots: { actions: actionsSlot } })
      await setWidth(800)

      expect(wrapper.find('.ui-data-table__head--actions').text()).toBe('Aktionen')
      await wrapper.find('[data-test="actions-2-trigger"]').trigger('click')
      await flushPromises()
      document.body.querySelector('[data-test="actions-2-item-delete"]').click()

      expect(rowClick).not.toHaveBeenCalled()
    })

    it('renders row actions in the card header', () => {
      const wrapper = mountTable({ slots: { actions: actionsSlot } })

      expect(wrapper.find('[data-test="ui-data-table-card-1"] header [data-test="actions-1-trigger"]').exists()).toBe(true)
    })

    it('renders cards without header when no title, subtitle or actions exist', () => {
      const wrapper = mountTable({ props: { columns: defineColumns([{ name: 'volume', label: 'Volumen' }]) } })

      expect(wrapper.find('[data-test="ui-data-table-card-1"] header').exists()).toBe(false)
      expect(line(wrapper, 'ui-data-table-card-1-line-volume')).toEqual(['Volumen', '4200'])
    })
  })

  describe('Empty and loading', () => {
    it('shows the empty state without rows', () => {
      const wrapper = mountTable({ props: { rows: [], emptyDescription: 'Starte Dein erstes Training.' } })

      const empty = wrapper.find('[data-test="ui-empty-state"]')
      expect(empty.text()).toContain('Noch keine Trainings')
      expect(empty.text()).toContain('Starte Dein erstes Training.')
      expect(empty.find('.q-icon').classes()).toContain(icons.data.list)
      expect(wrapper.find('[data-test="ui-data-table-cards"]').exists()).toBe(false)
    })

    it('shows the spinner instead of the empty state while loading', () => {
      const wrapper = mountTable({ props: { rows: [], loading: true } })

      expect(wrapper.find('[data-test="ui-empty-state"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="ui-data-table-loading"] .q-spinner').exists()).toBe(true)
    })
  })

  describe('Load more', () => {
    it('emits load-more when the end becomes visible and again after a finished load', async () => {
      const wrapper = mountTable()

      await setEndVisible(true)
      await wrapper.setProps({ loading: true })
      await wrapper.setProps({ loading: false })
      await setEndVisible(false)
      await wrapper.setProps({ loading: true })
      await wrapper.setProps({ loading: false })

      expect(wrapper.emitted('load-more')).toHaveLength(2)
    })

    it('does not emit load-more without rows', async () => {
      const wrapper = mountTable({ props: { rows: [] } })

      await setEndVisible(true)

      expect(wrapper.emitted('load-more')).toBeUndefined()
    })
  })
})
