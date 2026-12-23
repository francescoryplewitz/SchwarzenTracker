import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { h } from 'vue'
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
// Distance between two rows, set by the tests of the card presentation
let rowGap = 0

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
      return { top: LIST_TOP + index * (ROW_HEIGHT + rowGap), height: ROW_HEIGHT }
    }
    return { top: LIST_TOP, height: items.length * ROW_HEIGHT }
  })
})

afterEach(() => {
  rowGap = 0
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

  describe('Expanded entry', () => {
    const EXPANDED_HEIGHT = 200
    const expanded = (wrapper, id) => wrapper.find(`[data-test="ui-sortable-list-expanded-${id}"]`)

    const mountExpandable = expandedId => mountWithQuasar(UiSortableList, {
      attachTo: document.body,
      props: { items, handleLabel: 'Ziehen zum Sortieren', expandedId },
      slots: {
        default: '<template #default="{ item }"><span class="row-text">{{ item.name }}</span></template>',
        expanded: '<template #expanded="{ item, index }"><span class="sets-text">Sätze von {{ index + 1 }}. {{ item.name }}</span></template>'
      }
    }).wrapper

    // An expanded entry is EXPANDED_HEIGHT higher and pushes the rows below it down
    beforeEach(() => {
      Element.prototype.getBoundingClientRect.mockImplementation(function () {
        if (!this.classList.contains('ui-sortable-list__item')) {
          return { top: LIST_TOP, height: 0 }
        }
        const height = element => ROW_HEIGHT + (element.querySelector('.ui-sortable-list__expanded') ? EXPANDED_HEIGHT : 0)
        const entries = Array.from(this.parentElement.querySelectorAll('.ui-sortable-list__item'))
        const top = entries.slice(0, entries.indexOf(this)).reduce((sum, element) => sum + height(element), LIST_TOP)
        return { top, height: height(this) }
      })
    })

    it('renders the expanded slot under the row of the expanded item only', async () => {
      const wrapper = mountExpandable('b')

      expect(wrapper.findAll('.sets-text').map(text => text.text())).toEqual(['Sätze von 2. Schulterdrücken'])
      expect(item(wrapper, 'b').classes()).toContain('ui-sortable-list__item--expanded')
      expect(item(wrapper, 'b').element.lastElementChild).toBe(expanded(wrapper, 'b').element)
      expect(handle(wrapper, 'b').element.nextElementSibling).toBe(expanded(wrapper, 'b').element)
      expect(item(wrapper, 'a').classes()).not.toContain('ui-sortable-list__item--expanded')

      await wrapper.setProps({ expandedId: 'c' })
      expect(wrapper.findAll('.sets-text').map(text => text.text())).toEqual(['Sätze von 3. Rudern'])

      await wrapper.setProps({ expandedId: null })
      expect(wrapper.find('.sets-text').exists()).toBe(false)
    })

    it('collapses while its own row is dragged and expands again after the drop', async () => {
      const wrapper = mountExpandable('b')

      await press(wrapper, 'b', 178)
      expect(wrapper.find('.sets-text').exists()).toBe(false)
      expect(item(wrapper, 'b').classes()).not.toContain('ui-sortable-list__item--expanded')
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').attributes('style')).toBe('top: 58px; height: 40px;')

      // All rows are plain again: the center of row b passes the middle of row c
      await dragTo(wrapper, 178 + 60)
      expect(transform(wrapper, 'c')).toBe('translateY(-52px)')

      await release(wrapper)

      expect(wrapper.emitted('reorder')).toEqual([[['a', 'c', 'b', 'd'], { id: 'b', index: 2 }]])
      expect(expanded(wrapper, 'b').exists()).toBe(true)
    })

    it('leaves the expanded entry open while another row is dragged, so the row stays under the pointer', async () => {
      const wrapper = mountExpandable('a')

      // Row c starts at 100 + 252 + 52
      await press(wrapper, 'c', 430)

      expect(expanded(wrapper, 'a').exists()).toBe(true)
      expect(transform(wrapper, 'c')).toBe('translateY(0px)')
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').attributes('style')).toBe('top: 310px; height: 40px;')

      // The center of row c passes the middle of row b
      await dragTo(wrapper, 430 - 60)
      expect(transform(wrapper, 'b')).toBe('translateY(52px)')
      expect(wrapper.find('[data-test="ui-sortable-list-placeholder"]').attributes('style')).toBe('top: 258px; height: 40px;')

      await release(wrapper)

      expect(wrapper.emitted('reorder')).toEqual([[['a', 'c', 'b', 'd'], { id: 'c', index: 1 }]])
      expect(expanded(wrapper, 'a').exists()).toBe(true)
    })

    it('expands again when its row is released before the list collapsed', async () => {
      const wrapper = mountExpandable('b')

      pointer(handle(wrapper, 'b').element, 'pointerdown', 178)
      pointer(window, 'pointerup', 178)
      await wrapper.vm.$nextTick()

      expect(wrapper.emitted('reorder')).toBeUndefined()
      expect(expanded(wrapper, 'b').exists()).toBe(true)
      expect(item(wrapper, 'b').classes()).not.toContain('ui-sortable-list__item--lifted')
    })

    it('reorders with the arrow keys while an entry is expanded', async () => {
      const wrapper = mountExpandable('b')

      await handle(wrapper, 'b').trigger('keydown', { key: 'ArrowDown' })

      expect(wrapper.emitted('reorder')).toEqual([[['a', 'c', 'b', 'd'], { id: 'b', index: 2 }]])
      expect(expanded(wrapper, 'b').exists()).toBe(true)
    })
  })

  describe('Swipe to remove', () => {
    // Like `pointer`, sideways
    const swipePointer = (target, type, clientX, pointerId = 1) => {
      const event = new MouseEvent(type, { clientX, button: 0, bubbles: true })
      Object.defineProperty(event, 'pointerId', { value: pointerId })
      target.dispatchEvent(event)
    }
    const remove = wrapper => wrapper.find('[data-test="ui-sortable-list-remove"]')
    const swipeTo = async (wrapper, id, clientX) => {
      swipePointer(item(wrapper, id).element, 'pointerdown', 300)
      swipePointer(window, 'pointermove', clientX)
      await wrapper.vm.$nextTick()
    }
    const end = async (wrapper, type = 'pointerup') => {
      swipePointer(window, type, 0)
      await wrapper.vm.$nextTick()
    }

    it('follows the finger to the left, shows the delete symbol and removes past the distance', async () => {
      const wrapper = mountList({ removable: true })

      await swipeTo(wrapper, 'b', 250)
      expect(transform(wrapper, 'b')).toBe('translateX(-50px)')
      expect(remove(wrapper).attributes('style')).toBe('width: 50px;')
      expect(remove(wrapper).classes()).not.toContain('ui-sortable-list__remove--armed')

      swipePointer(window, 'pointermove', 200)
      await wrapper.vm.$nextTick()
      expect(remove(wrapper).classes()).toContain('ui-sortable-list__remove--armed')

      await end(wrapper)

      expect(wrapper.emitted('remove')).toEqual([['b']])
      expect(transform(wrapper, 'b')).toBe('')
      expect(remove(wrapper).exists()).toBe(false)
    })

    it('snaps back when released early, to the right or when the page scrolls instead', async () => {
      const wrapper = mountList({ removable: true })

      await swipeTo(wrapper, 'b', 250)
      await end(wrapper)
      await swipeTo(wrapper, 'b', 500)
      expect(transform(wrapper, 'b')).toBe('translateX(0px)')
      await end(wrapper)
      await swipeTo(wrapper, 'b', 100)
      await end(wrapper, 'pointercancel')

      expect(wrapper.emitted('remove')).toBeUndefined()
      expect(transform(wrapper, 'b')).toBe('')
    })

    it('swallows the tap that ends a swipe, a plain tap reaches the row', async () => {
      const onClick = vi.fn()
      const wrapper = mountWithQuasar(UiSortableList, {
        attachTo: document.body,
        props: { items, handleLabel: 'Ziehen zum Sortieren', removable: true },
        slots: { default: () => h('button', { class: 'row-button', onClick }) }
      }).wrapper
      const button = wrapper.find('.row-button')

      await swipeTo(wrapper, 'a', 250)
      await end(wrapper)
      await button.trigger('click')
      expect(onClick).not.toHaveBeenCalled()

      await button.trigger('click')
      expect(onClick).toHaveBeenCalledTimes(1)

      // A swipe without a tap at its end leaves the next tap alone
      await swipeTo(wrapper, 'a', 250)
      await end(wrapper)
      swipePointer(button.element, 'pointerdown', 300)
      await end(wrapper)
      await button.trigger('click')
      expect(onClick).toHaveBeenCalledTimes(2)
    })

    it('does not swipe without `removable` and not from the handle', async () => {
      const plain = mountList()
      await swipeTo(plain, 'b', 100)
      expect(transform(plain, 'b')).toBe('')
      await end(plain)

      const wrapper = mountList({ removable: true })
      await press(wrapper, 'b', 178)
      swipePointer(window, 'pointermove', 100)
      await release(wrapper)

      expect(wrapper.emitted('remove')).toBeUndefined()
      expect(remove(wrapper).exists()).toBe(false)
    })
  })

  describe('Cards', () => {
    it('shows one surface for all rows by default', () => {
      const wrapper = mountList()

      expect(wrapper.find('.ui-sortable-list__rows').classes()).toContain('ui-group')
      expect(item(wrapper, 'a').classes()).not.toContain('ui-group')
    })

    it('shows every entry as its own card, a muted item without fill', () => {
      const wrapper = mountList({ cards: true, items: [{ ...items[0], muted: true }, ...items.slice(1)] })

      expect(wrapper.find('.ui-sortable-list__rows').classes()).not.toContain('ui-group')
      expect(wrapper.find('.ui-sortable-list__rows').classes()).toContain('ui-sortable-list__rows--cards')
      expect(item(wrapper, 'a').classes()).toEqual(expect.arrayContaining(['ui-group', 'ui-sortable-list__item--muted']))
      expect(item(wrapper, 'b').classes()).toContain('ui-group')
      expect(item(wrapper, 'b').classes()).not.toContain('ui-sortable-list__item--muted')
    })

    it('moves the cards between origin and target by a card and its gap', async () => {
      rowGap = 8
      const wrapper = mountList({ cards: true })

      await press(wrapper, 'a', 126)
      await dragTo(wrapper, 126 + 130)

      expect(transform(wrapper, 'b')).toBe('translateY(-60px)')
      expect(transform(wrapper, 'c')).toBe('translateY(-60px)')
      expect(transform(wrapper, 'd')).toBe('')
    })
  })

  it('shows no handles while locked', () => {
    const wrapper = mountList({ locked: true })

    expect(wrapper.find('.ui-sortable-list__handle').exists()).toBe(false)
    expect(wrapper.findAll('.row-text')).toHaveLength(items.length)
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
