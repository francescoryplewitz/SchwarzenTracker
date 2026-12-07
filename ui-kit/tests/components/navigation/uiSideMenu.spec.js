import { describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { UiSideMenu } from '../../../src/components/navigation/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.body.querySelector(selector)

const items = [
  { value: 'training', label: 'Training', icon: icons.navigation.training },
  { value: 'history', label: 'Verlauf', icon: icons.navigation.history },
  { value: 'unsent', label: 'Nicht übertragen', icon: icons.action.retry, count: 3 }
]

// Host page with a real v-model, so the menu opens and closes like in the app
const Host = defineComponent({
  name: 'SideMenuHost',
  components: { UiSideMenu },
  props: {
    withSlots: { type: Boolean, default: false }
  },
  setup () {
    return { open: ref(false), items, selected: ref('') }
  },
  template: `
    <button data-test="host-open" @click="open = true">Menü</button>
    <span data-test="host-state">{{ open }}</span>
    <span data-test="host-selected">{{ selected }}</span>
    <ui-side-menu v-model="open" title="SchwarzenTracker" close-label="Menü schließen" :items="items" @select="selected = $event">
      <template v-if="withSlots" #header><p data-test="host-header">Hallo Alex</p></template>
      <template v-if="withSlots" #footer><p data-test="host-footer">Version 1.0</p></template>
    </ui-side-menu>
  `
})

const openMenu = async (props = {}) => {
  const { wrapper } = mountWithQuasar(Host, { attachTo: document.body, props })
  await wrapper.find('[data-test="host-open"]').trigger('click')
  await vi.waitFor(() => expect(query('[data-test="ui-side-menu"]')).not.toBe(null))
  return wrapper
}

const isOpen = wrapper => wrapper.find('[data-test="host-state"]').text() === 'true'

// jsdom has no Touch constructor, so plain events carry the touch points
const touch = (target, type, x, y) => {
  const event = new Event(type, { bubbles: true, cancelable: true })
  event.touches = [{ clientX: x, clientY: y }]
  target.dispatchEvent(event)
  return event
}

const drag = (target, distanceX, distanceY, endEvent = 'touchend') => {
  touch(target, 'touchstart', 250, 300)
  const move = touch(target, 'touchmove', 250 + distanceX, 300 + distanceY)
  target.dispatchEvent(new Event(endEvent, { bubbles: true }))
  return move
}

describe('UiSideMenu', () => {
  describe('Rendering', () => {
    it('opens as a liquid glass panel from the left with title, close button and items', async () => {
      await openMenu()

      expect(query('.ui-side-menu-dialog .q-dialog__inner--left')).not.toBe(null)
      expect(query('[data-test="ui-side-menu"]').classList).toContain('ui-glass--liquid')
      expect(query('[data-test="ui-side-menu-title"]').textContent.trim()).toBe('SchwarzenTracker')
      expect(query('[data-test="ui-side-menu-close"]').getAttribute('aria-label')).toBe('Menü schließen')
      expect(query('nav[aria-label="SchwarzenTracker"]')).not.toBe(null)
      expect(query('[data-test="ui-side-menu-training-label"]').textContent).toBe('Training')
      expect(query(`[data-test="ui-side-menu-history"] .${icons.navigation.history}`)).not.toBe(null)
      expect(query('[data-test="ui-side-menu-footer"]')).toBe(null)
    })

    it('shows the count of an item and none without a count', async () => {
      await openMenu()

      expect(query('[data-test="ui-side-menu-unsent-count"]').textContent.trim()).toBe('3')
      expect(query('[data-test="ui-side-menu-training-count"]')).toBe(null)
    })

    it('renders the header and footer slots', async () => {
      await openMenu({ withSlots: true })

      expect(query('[data-test="host-header"]')).not.toBe(null)
      expect(query('[data-test="ui-side-menu-footer"] [data-test="host-footer"]')).not.toBe(null)
    })
  })

  describe('Selecting and closing', () => {
    it('emits the selected value and closes', async () => {
      const wrapper = await openMenu()

      query('[data-test="ui-side-menu-history"]').click()

      await vi.waitFor(() => expect(isOpen(wrapper)).toBe(false))
      expect(wrapper.find('[data-test="host-selected"]').text()).toBe('history')
    })

    it('closes with the close button', async () => {
      const wrapper = await openMenu()

      query('[data-test="ui-side-menu-close"]').click()

      await vi.waitFor(() => expect(isOpen(wrapper)).toBe(false))
      await vi.waitFor(() => expect(query('[data-test="ui-side-menu"]')).toBe(null))
    })

    it('closes with the escape key', async () => {
      const wrapper = await openMenu()

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }))
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', keyCode: 27 }))

      await vi.waitFor(() => expect(isOpen(wrapper)).toBe(false))
    })
  })

  describe('Swipe to close', () => {
    it('closes after a leftward swipe beyond the threshold and opens again at its place', async () => {
      const wrapper = await openMenu()
      const panel = query('[data-test="ui-side-menu"]')
      const row = query('[data-test="ui-side-menu-training"]')

      touch(row, 'touchstart', 250, 300)
      const move = touch(row, 'touchmove', 130, 310)
      await flushPromises()
      expect(move.defaultPrevented).toBe(true)
      expect(panel.style.transform).toBe('translateX(-120px)')
      row.dispatchEvent(new Event('touchend', { bubbles: true }))

      await vi.waitFor(() => expect(isOpen(wrapper)).toBe(false))
      await vi.waitFor(() => expect(query('[data-test="ui-side-menu"]')).toBe(null))

      await wrapper.find('[data-test="host-open"]').trigger('click')
      await vi.waitFor(() => expect(query('[data-test="ui-side-menu"]')).not.toBe(null))
      expect(query('[data-test="ui-side-menu"]').style.transform).toBe('')
    })

    it.each([
      ['a short leftward swipe', -50, 0],
      ['a rightward swipe', 150, 0],
      ['a vertical swipe', -20, 150],
      ['a tiny movement', -3, 5]
    ])('springs back after %s', async (_, distanceX, distanceY) => {
      const wrapper = await openMenu()
      const panel = query('[data-test="ui-side-menu"]')

      drag(panel, distanceX, distanceY)
      await flushPromises()

      expect(isOpen(wrapper)).toBe(true)
      expect(panel.style.transform).toBe('')
    })

    it('follows the finger while dragging and ignores moves after a vertical decision', async () => {
      await openMenu()
      const panel = query('[data-test="ui-side-menu"]')

      touch(panel, 'touchstart', 250, 300)
      touch(panel, 'touchmove', 210, 300)
      await flushPromises()
      expect(panel.style.transform).toBe('translateX(-40px)')
      expect(panel.classList).toContain('ui-side-menu--dragging')
      panel.dispatchEvent(new Event('touchend', { bubbles: true }))

      touch(panel, 'touchstart', 250, 300)
      touch(panel, 'touchmove', 245, 360)
      const late = touch(panel, 'touchmove', 100, 360)
      await flushPromises()
      expect(late.defaultPrevented).toBe(false)
      expect(panel.style.transform).toBe('')
    })

    it('ignores moves without a touch start', async () => {
      await openMenu()
      const panel = query('[data-test="ui-side-menu"]')

      const move = touch(panel, 'touchmove', 100, 300)

      expect(move.defaultPrevented).toBe(false)
    })

    it('springs back when the system cancels a long swipe', async () => {
      const wrapper = await openMenu()
      const panel = query('[data-test="ui-side-menu"]')

      drag(panel, -150, 0, 'touchcancel')
      await flushPromises()

      expect(isOpen(wrapper)).toBe(true)
      expect(panel.style.transform).toBe('')
    })

    it('springs back when the parent keeps the menu open', async () => {
      const { wrapper } = mountWithQuasar(UiSideMenu, {
        attachTo: document.body,
        props: { modelValue: true, title: 'Menü', closeLabel: 'Schließen', items }
      })
      await vi.waitFor(() => expect(query('[data-test="ui-side-menu"]')).not.toBe(null))
      const panel = query('[data-test="ui-side-menu"]')

      drag(panel, -150, 0)
      await flushPromises()

      expect(wrapper.emitted('update:modelValue')).toEqual([[false]])
      expect(panel.style.transform).toBe('')
    })
  })
})
