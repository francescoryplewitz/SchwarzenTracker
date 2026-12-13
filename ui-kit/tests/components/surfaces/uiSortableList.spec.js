import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UiListRow, UiSortableList } from '../../../src/components/surfaces/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const items = [
  { id: 'a', name: 'Bankdrücken' },
  { id: 'b', name: 'Schulterdrücken' },
  { id: 'c', name: 'Rudern' },
  { id: 'd', name: 'Seitheben' }
]

const LIST_TOP = 100
const ROW_HEIGHT = 52

const mountList = (props = {}) => mountWithQuasar(UiSortableList, {
  attachTo: document.body,
  props: { items, handleLabel: 'Ziehen zum Sortieren', ...props },
  slots: { default: '<template #default="{ item, index }"><span class="row-text">{{ index + 1 }}. {{ item.name }}</span></template>' }
}).wrapper

// jsdom has no layout: the list starts at LIST_TOP and every row is ROW_HEIGHT high
beforeEach(() => {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function () {
    if (this.classList.contains('ui-sortable-list__item')) {
      const index = Array.from(this.parentElement.querySelectorAll('.ui-sortable-list__item')).indexOf(this)
      return { top: LIST_TOP + index * ROW_HEIGHT, height: ROW_HEIGHT }
    }
    return { top: LIST_TOP, height: items.length * ROW_HEIGHT }
  })
})

afterEach(() => {
  vi.restoreAllMocks()
})

// jsdom has no PointerEvent: a MouseEvent with the pointerId of the pointer stands in
const pointer = (target, type, clientY, { pointerId = 1, button = 0 } = {}) => {
  const event = new MouseEvent(type, { clientY, button, bubbles: true })
  Object.defineProperty(event, 'pointerId', { value: pointerId })
  target.dispatchEvent(event)
}
const handle = (wrapper, id) => wrapper.find(`[data-test="ui-sortable-list-handle-${id}"]`)
const item = (wrapper, id) => wrapper.find(`[data-test="ui-sortable-list-item-${id}"]`)
const transform = (wrapper, id) => item(wrapper, id).element.style.transform

const press = async (wrapper, id, clientY, options) => {
  pointer(handle(wrapper, id).element, 'pointerdown', clientY, options)
  await wrapper.vm.$nextTick()
}

const dragTo = async (wrapper, clientY, options) => {
  pointer(window, 'pointermove', clientY, options)
  await wrapper.vm.$nextTick()
}

const release = async (wrapper, type = 'pointerup', options) => {
  pointer(window, type, 0, options)
  await wrapper.vm.$nextTick()
}

describe('UiSortableList', () => {
  describe('Rendering', () => {
    it('renders the slot per item with a labelled handle on the right', () => {
      const wrapper = mountList({ caption: '4 Übungen' })

      expect(wrapper.find('[data-test="ui-sortable-list-caption"]').text()).toBe('4 Übungen')
      expect(wrapper.findAll('.row-text').map(text => text.text())).toEqual(['1. Bankdrücken', '2. Schulterdrücken', '3. Rudern', '4. Seitheben'])
      const firstHandle = handle(wrapper, 'a')
      expect(firstHandle.attributes('aria-label')).toBe('Ziehen zum Sortieren')
      expect(firstHandle.find('.q-icon').classes()).toContain(icons.action.reorder)
      expect(item(wrapper, 'a').element.lastElementChild).toBe(firstHandle.element)
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').exists()).toBe(false)
    })

    it('renders no caption without one and takes kit rows in the slot', () => {
      const wrapper = mountWithQuasar(UiSortableList, {
        props: { items, handleLabel: 'Ziehen', testId: 'order' },
        global: { components: { UiListRow } },
        slots: { default: '<template #default="{ item, index }"><ui-list-row :label="item.name" :number="index + 1" :clickable="false" /></template>' }
      }).wrapper

      expect(wrapper.find('[data-test="order-caption"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="order-item-c"] [data-test="ui-list-row-number"]').text()).toBe('3')
      expect(wrapper.find('[data-test="order-handle-c"]').exists()).toBe(true)
    })
  })

  describe('Dragging', () => {
    it('lifts the row, follows the pointer and shows the placeholder at the target', async () => {
      const wrapper = mountList()

      await press(wrapper, 'a', 126)
      expect(item(wrapper, 'a').classes()).toContain('ui-sortable-list__item--lifted')
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').attributes('style')).toBe('top: 6px; height: 40px;')

      // Center of row a passes the middle of row b and c
      await dragTo(wrapper, 126 + 110)

      expect(transform(wrapper, 'a')).toBe('translateY(110px)')
      expect(transform(wrapper, 'b')).toBe('translateY(-52px)')
      expect(transform(wrapper, 'c')).toBe('translateY(-52px)')
      expect(transform(wrapper, 'd')).toBe('')
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').attributes('style')).toBe('top: 110px; height: 40px;')
      expect(wrapper.emitted('reorder')).toBeUndefined()
    })

    it('emits the new id order on drop and settles the rows', async () => {
      const wrapper = mountList()

      await press(wrapper, 'a', 126)
      await dragTo(wrapper, 126 + 110)
      await release(wrapper)

      expect(wrapper.emitted('reorder')).toEqual([[['b', 'c', 'a', 'd'], { id: 'a', index: 2 }]])
      expect(item(wrapper, 'a').classes()).not.toContain('ui-sortable-list__item--lifted')
      expect(transform(wrapper, 'b')).toBe('')
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').exists()).toBe(false)
    })

    it('moves a row upwards and makes room below the target', async () => {
      const wrapper = mountList()

      await press(wrapper, 'd', 282)
      await dragTo(wrapper, 282 - 120)

      expect(transform(wrapper, 'a')).toBe('')
      expect(transform(wrapper, 'b')).toBe('translateY(52px)')
      expect(transform(wrapper, 'c')).toBe('translateY(52px)')
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').attributes('style')).toBe('top: 58px; height: 40px;')

      await release(wrapper)

      expect(wrapper.emitted('reorder')).toEqual([[['a', 'd', 'b', 'c'], { id: 'd', index: 1 }]])
    })

    it('emits nothing when dropped in place and stops following the pointer', async () => {
      const wrapper = mountList()

      await press(wrapper, 'b', 178)
      await dragTo(wrapper, 190)
      await release(wrapper)
      await dragTo(wrapper, 400)
      await release(wrapper)

      expect(wrapper.emitted('reorder')).toBeUndefined()
      expect(transform(wrapper, 'b')).toBe('')
    })

    it('drops nothing when the pointer is cancelled', async () => {
      const wrapper = mountList()

      await press(wrapper, 'a', 126)
      await dragTo(wrapper, 300)
      await release(wrapper, 'pointercancel')

      expect(wrapper.emitted('reorder')).toBeUndefined()
      expect(item(wrapper, 'a').classes()).not.toContain('ui-sortable-list__item--lifted')
    })

    it('ignores a press with another button than the primary one', async () => {
      const wrapper = mountList()

      await press(wrapper, 'a', 126, { button: 2 })
      await dragTo(wrapper, 300)
      await release(wrapper)

      expect(item(wrapper, 'a').classes()).not.toContain('ui-sortable-list__item--lifted')
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').exists()).toBe(false)
      expect(wrapper.emitted('reorder')).toBeUndefined()
    })

    it('follows only the pointer that lifted the row and ignores a second press', async () => {
      const wrapper = mountList()

      await press(wrapper, 'a', 126)
      await press(wrapper, 'd', 282, { pointerId: 2 })
      expect(item(wrapper, 'd').classes()).not.toContain('ui-sortable-list__item--lifted')

      await dragTo(wrapper, 400, { pointerId: 2 })
      expect(transform(wrapper, 'a')).toBe('translateY(0px)')

      await release(wrapper, 'pointerup', { pointerId: 2 })
      await release(wrapper, 'pointercancel', { pointerId: 2 })
      expect(item(wrapper, 'a').classes()).toContain('ui-sortable-list__item--lifted')

      await dragTo(wrapper, 126 + 110)
      await release(wrapper)

      expect(wrapper.emitted('reorder')).toEqual([[['b', 'c', 'a', 'd'], { id: 'a', index: 2 }]])
    })

    it('stops listening when unmounted during a drag', async () => {
      const wrapper = mountList()
      const removeListener = vi.spyOn(window, 'removeEventListener')

      await press(wrapper, 'a', 126)
      wrapper.unmount()

      expect(removeListener.mock.calls.map(([type]) => type)).toEqual(expect.arrayContaining(['pointermove', 'pointerup', 'pointercancel']))
    })
  })

  describe('Keyboard', () => {
    it('moves the row of the focused handle with the arrow keys', async () => {
      const wrapper = mountList()

      await handle(wrapper, 'b').trigger('keydown', { key: 'ArrowDown' })
      await handle(wrapper, 'b').trigger('keydown', { key: 'ArrowUp' })

      expect(wrapper.emitted('reorder')).toEqual([[['a', 'c', 'b', 'd'], { id: 'b', index: 2 }], [['b', 'a', 'c', 'd'], { id: 'b', index: 0 }]])
    })

    it('ignores moves beyond the ends of the list', async () => {
      const wrapper = mountList()

      await handle(wrapper, 'a').trigger('keydown', { key: 'ArrowUp' })
      await handle(wrapper, 'd').trigger('keydown', { key: 'ArrowDown' })

      expect(wrapper.emitted('reorder')).toBeUndefined()
    })
  })
})
