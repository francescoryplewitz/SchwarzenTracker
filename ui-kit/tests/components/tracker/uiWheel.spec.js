import { describe, expect, it } from 'vitest'
import { UiWheel } from '../../../src/components/tracker/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const values = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]

const mountWheel = (props = {}) => {
  const { wrapper } = mountWithQuasar(UiWheel, {
    attachTo: document.body,
    props: {
      modelValue: 4,
      values,
      ariaLabel: 'Pausenzeit',
      'onUpdate:modelValue': value => wrapper.setProps({ modelValue: value }),
      ...props
    }
  })
  return wrapper
}

const wheel = wrapper => wrapper.find('[data-test="ui-wheel"]')
const rowTexts = wrapper => wrapper.findAll('[data-test="ui-wheel-row"]').map(row => row.text())
const selectedRow = wrapper => wrapper.find('.ui-wheel__row--d0')
const emitted = wrapper => (wrapper.emitted('update:modelValue') ?? []).map(([value]) => value)

// jsdom has no Touch constructor, so plain events carry the touch points
const touch = (target, type, y) => {
  const event = new Event(type, { bubbles: true, cancelable: true })
  event.touches = [{ clientX: 100, clientY: y }]
  target.element.dispatchEvent(event)
  return event
}

describe('UiWheel', () => {
  describe('Rendering', () => {
    it('shows the selected value in the band with two fading rows on each side', () => {
      const wrapper = mountWheel()

      expect(rowTexts(wrapper)).toEqual(['1', '2', '3', '4', '5', '6', '7'])
      expect(selectedRow(wrapper).text()).toBe('4')
      expect(wrapper.findAll('.ui-wheel__row--d1').map(row => row.text())).toEqual(['3', '5'])
      expect(wrapper.findAll('.ui-wheel__row--d2').map(row => row.text())).toEqual(['2', '6'])
      expect(wrapper.findAll('.ui-wheel__row--d3').map(row => row.text())).toEqual(['1', '7'])
      expect(selectedRow(wrapper).attributes('style')).toContain('translateY(72px)')
      expect(wrapper.find('.ui-wheel__band').exists()).toBe(true)
    })

    it('stops at the ends of the list', () => {
      const wrapper = mountWheel({ modelValue: 0 })

      expect(rowTexts(wrapper)).toEqual(['0', '1', '2', '3'])
    })

    it('formats values and shows the label in the band', () => {
      const wrapper = mountWheel({ label: 'kg', formatter: value => `#${value}` })

      expect(selectedRow(wrapper).text()).toBe('#4')
      expect(wrapper.find('[data-test="ui-wheel-label"]').text()).toBe('kg')
    })

    it('renders no label without one and accepts string values', () => {
      const wrapper = mountWheel({ modelValue: 'b', values: ['a', 'b', 'c'] })

      expect(wrapper.find('[data-test="ui-wheel-label"]').exists()).toBe(false)
      expect(selectedRow(wrapper).text()).toBe('b')
    })

    it('exposes the selection as spinbutton', () => {
      const wrapper = mountWheel({ label: 'kg' })

      expect(wheel(wrapper).attributes()).toMatchObject({
        role: 'spinbutton',
        tabindex: '0',
        'aria-label': 'Pausenzeit',
        'aria-valuenow': '4',
        'aria-valuemin': '0',
        'aria-valuemax': '9',
        'aria-valuetext': '4 kg'
      })
    })
  })

  describe('Touch', () => {
    it('follows the finger and snaps to the nearest row on release', async () => {
      const wrapper = mountWheel()

      touch(wheel(wrapper), 'touchstart', 300)
      const move = touch(wheel(wrapper), 'touchmove', 300 - 36 * 2 - 10)
      await wrapper.vm.$nextTick()

      expect(move.defaultPrevented).toBe(true)
      expect(wheel(wrapper).classes()).toContain('ui-wheel--dragging')
      expect(selectedRow(wrapper).text()).toBe('6')
      expect(emitted(wrapper)).toEqual([])

      touch(wheel(wrapper), 'touchend', 0)
      await wrapper.vm.$nextTick()

      expect(emitted(wrapper)).toEqual([6])
      expect(selectedRow(wrapper).text()).toBe('6')
      expect(selectedRow(wrapper).attributes('style')).toContain('translateY(72px)')
      expect(wheel(wrapper).classes()).not.toContain('ui-wheel--dragging')
    })

    it('scrolls back down and clamps at the first value', async () => {
      const wrapper = mountWheel({ modelValue: 2 })

      touch(wheel(wrapper), 'touchstart', 100)
      touch(wheel(wrapper), 'touchmove', 100 + 36 * 5)
      touch(wheel(wrapper), 'touchcancel', 0)
      await wrapper.vm.$nextTick()

      expect(emitted(wrapper)).toEqual([0])
    })

    it('emits nothing when the wheel snaps back to the same row', async () => {
      const wrapper = mountWheel()

      touch(wheel(wrapper), 'touchstart', 100)
      touch(wheel(wrapper), 'touchmove', 90)
      touch(wheel(wrapper), 'touchend', 0)
      await wrapper.vm.$nextTick()

      expect(emitted(wrapper)).toEqual([])
    })

    it('keeps the gesture away from a surrounding sheet', () => {
      const wrapper = mountWheel()
      const outside = []
      const listener = event => outside.push(event.type)
      document.body.addEventListener('touchstart', listener)

      touch(wheel(wrapper), 'touchstart', 100)
      document.body.removeEventListener('touchstart', listener)

      expect(outside).toEqual([])
    })
  })

  describe('Mouse wheel', () => {
    it('moves one row per row height and at most one per event', async () => {
      const wrapper = mountWheel()

      await wheel(wrapper).trigger('wheel', { deltaY: 20 })
      expect(emitted(wrapper)).toEqual([])

      await wheel(wrapper).trigger('wheel', { deltaY: 20 })
      await wheel(wrapper).trigger('wheel', { deltaY: 120 })
      await wheel(wrapper).trigger('wheel', { deltaY: -100 })

      expect(emitted(wrapper)).toEqual([5, 6, 5])
    })
  })

  describe('Keyboard', () => {
    it('steps with ArrowUp and ArrowDown and stops at the ends', async () => {
      const wrapper = mountWheel({ modelValue: 8 })

      await wheel(wrapper).trigger('keydown', { key: 'ArrowDown' })
      await wheel(wrapper).trigger('keydown', { key: 'ArrowDown' })
      await wheel(wrapper).trigger('keydown', { key: 'ArrowUp' })

      expect(emitted(wrapper)).toEqual([9, 8])
      expect(wheel(wrapper).attributes('aria-valuenow')).toBe('8')
    })
  })
})
