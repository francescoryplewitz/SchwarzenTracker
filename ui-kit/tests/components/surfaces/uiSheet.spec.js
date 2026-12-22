import { describe, expect, it, vi } from 'vitest'
import { defineComponent, ref } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { UiSheet } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const query = selector => document.body.querySelector(selector)

// Host page with a real v-model, so the sheet opens and closes like in the app
const Host = defineComponent({
  name: 'SheetHost',
  components: { UiSheet },
  props: {
    subtitle: { type: String, default: undefined },
    withFooter: { type: Boolean, default: false },
    withHeaderActions: { type: Boolean, default: false },
    beforeClose: { type: Function, default: undefined }
  },
  emits: ['hide'],
  setup () {
    return { open: ref(false) }
  },
  template: `
    <button data-test="host-open" @click="open = true">Öffnen</button>
    <span data-test="host-state">{{ open }}</span>
    <ui-sheet v-model="open" title="Muskelgruppe wählen" :subtitle="subtitle" close-label="Schließen" test-id="host-sheet" :before-close="beforeClose" @hide="$emit('hide')">
      <p data-test="host-body">Inhalt</p>
      <template v-if="withFooter" #footer><button data-test="host-apply">Übernehmen</button></template>
      <template v-if="withHeaderActions" #header-actions><button data-test="host-done" @click="open = false">Fertig</button></template>
    </ui-sheet>
  `
})

const openSheet = async (props = {}) => {
  const { wrapper } = mountWithQuasar(Host, { attachTo: document.body, props })
  await wrapper.find('[data-test="host-open"]').trigger('click')
  await vi.waitFor(() => expect(query('[data-test="host-sheet"]')).not.toBe(null))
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
  touch(target, 'touchstart', 200, 300)
  const move = touch(target, 'touchmove', 200 + distanceX, 300 + distanceY)
  target.dispatchEvent(new Event(endEvent, { bubbles: true }))
  return move
}

describe('UiSheet', () => {
  it('emits hide once after it closed', async () => {
    const wrapper = await openSheet()

    query('[data-test="host-sheet-close"]').click()
    await flushPromises()
    expect(wrapper.emitted('hide')).toBeUndefined()

    await vi.waitFor(() => expect(wrapper.emitted('hide')).toHaveLength(1))
  })

  describe('Rendering', () => {
    it('opens as a solid bottom sheet with the grip as close button, title, subtitle and body', async () => {
      await openSheet({ subtitle: 'Filtert die Übungsliste' })

      expect(query('.ui-sheet-dialog .q-dialog__inner--bottom')).not.toBe(null)
      const sheet = query('[data-test="host-sheet"]')
      expect(sheet.classList).not.toContain('ui-glass')
      expect(sheet.firstElementChild.dataset.test).toBe('host-sheet-close')
      expect(query('[data-test="host-sheet-title"]').textContent.trim()).toBe('Muskelgruppe wählen')
      expect(query('[data-test="host-sheet-subtitle"]').textContent.trim()).toBe('Filtert die Übungsliste')
      expect(query('[data-test="host-sheet-body"] [data-test="host-body"]')).not.toBe(null)
      const close = query('[data-test="host-sheet-close"]')
      expect(close.getAttribute('aria-label')).toBe('Schließen')
      expect(close.querySelector('.q-icon')).toBe(null)
    })

    it('renders neither subtitle nor footer without content', async () => {
      await openSheet()

      expect(query('[data-test="host-sheet-subtitle"]')).toBe(null)
      expect(query('[data-test="host-sheet-footer"]')).toBe(null)
    })

    it('renders the footer slot', async () => {
      await openSheet({ withFooter: true })

      expect(query('[data-test="host-sheet-footer"] [data-test="host-apply"]')).not.toBe(null)
    })

    it('shows header actions top right', async () => {
      const wrapper = await openSheet({ withHeaderActions: true })

      const done = query('.ui-sheet__header [data-test="host-sheet-header-actions"] [data-test="host-done"]')
      expect(done.textContent).toBe('Fertig')

      done.click()

      await vi.waitFor(() => expect(isOpen(wrapper)).toBe(false))
    })
  })

  describe('Closing', () => {
    it('closes with the close button', async () => {
      const wrapper = await openSheet()

      query('[data-test="host-sheet-close"]').click()

      await vi.waitFor(() => expect(isOpen(wrapper)).toBe(false))
      await vi.waitFor(() => expect(query('[data-test="host-sheet"]')).toBe(null))
    })

    it('closes with the escape key', async () => {
      const wrapper = await openSheet()

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }))
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', keyCode: 27 }))

      await vi.waitFor(() => expect(isOpen(wrapper)).toBe(false))
    })

    it('stays open when beforeClose resolves false', async () => {
      const beforeClose = vi.fn(() => Promise.resolve(false))
      const wrapper = await openSheet({ beforeClose })

      query('[data-test="host-sheet-close"]').click()
      await flushPromises()

      expect(beforeClose).toHaveBeenCalledOnce()
      expect(isOpen(wrapper)).toBe(true)
      expect(query('[data-test="host-sheet"]')).not.toBe(null)
    })

    it('stays open on escape when beforeClose resolves false', async () => {
      const beforeClose = vi.fn(() => Promise.resolve(false))
      const wrapper = await openSheet({ beforeClose })

      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', keyCode: 27 }))
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape', keyCode: 27 }))
      await flushPromises()

      expect(beforeClose).toHaveBeenCalledOnce()
      expect(isOpen(wrapper)).toBe(true)
      expect(query('[data-test="host-sheet"]')).not.toBe(null)
    })

    it('stays open on a backdrop click when beforeClose resolves false', async () => {
      const beforeClose = vi.fn(() => Promise.resolve(false))
      const wrapper = await openSheet({ beforeClose })

      // Quasar dismisses on the primary-button press, not on click
      query('.ui-sheet-dialog .q-dialog__backdrop').dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
      await flushPromises()

      expect(beforeClose).toHaveBeenCalledOnce()
      expect(isOpen(wrapper)).toBe(true)
      expect(query('[data-test="host-sheet"]')).not.toBe(null)
    })
  })

  describe('Swipe to close', () => {
    it('closes after a downward swipe beyond the threshold', async () => {
      const wrapper = await openSheet()
      const sheet = query('[data-test="host-sheet"]')

      const move = drag(query('[data-test="host-body"]'), 10, 120)

      expect(move.defaultPrevented).toBe(true)
      await vi.waitFor(() => expect(isOpen(wrapper)).toBe(false))
      expect(sheet.style.transform).toBe('translateY(120px)')
      await vi.waitFor(() => expect(query('[data-test="host-sheet"]')).toBe(null))

      // Opened again, the sheet sits at its place instead of the swiped offset
      await wrapper.find('[data-test="host-open"]').trigger('click')
      await vi.waitFor(() => expect(query('[data-test="host-sheet"]')).not.toBe(null))
      expect(query('[data-test="host-sheet"]').style.transform).toBe('')
    })

    it.each([
      ['a short downward swipe', 0, 50],
      ['an upward swipe', 0, -150],
      ['a sideways swipe', 150, 20],
      ['a tiny movement', 3, 5]
    ])('springs back after %s', async (_, distanceX, distanceY) => {
      const wrapper = await openSheet()
      const sheet = query('[data-test="host-sheet"]')

      drag(sheet, distanceX, distanceY)
      await flushPromises()

      expect(isOpen(wrapper)).toBe(true)
      expect(sheet.style.transform).toBe('')
    })

    it('follows the finger while dragging and ignores moves after a sideways decision', async () => {
      await openSheet()
      const sheet = query('[data-test="host-sheet"]')

      touch(sheet, 'touchstart', 200, 300)
      touch(sheet, 'touchmove', 200, 340)
      await flushPromises()
      expect(sheet.style.transform).toBe('translateY(40px)')
      expect(sheet.classList).toContain('ui-sheet--dragging')
      sheet.dispatchEvent(new Event('touchend', { bubbles: true }))

      touch(sheet, 'touchstart', 200, 300)
      touch(sheet, 'touchmove', 260, 305)
      const late = touch(sheet, 'touchmove', 260, 450)
      await flushPromises()
      expect(late.defaultPrevented).toBe(false)
      expect(sheet.style.transform).toBe('')
    })

    it('springs back when the system cancels a long swipe', async () => {
      const wrapper = await openSheet()
      const sheet = query('[data-test="host-sheet"]')

      drag(sheet, 0, 150, 'touchcancel')
      await flushPromises()

      expect(isOpen(wrapper)).toBe(true)
      expect(sheet.style.transform).toBe('')
    })

    it('springs back when beforeClose vetoes the swipe', async () => {
      const wrapper = await openSheet({ beforeClose: () => false })
      const sheet = query('[data-test="host-sheet"]')

      drag(sheet, 0, 150)
      await flushPromises()

      expect(isOpen(wrapper)).toBe(true)
      expect(sheet.style.transform).toBe('')
    })

    it('lets a scrolled body scroll instead of closing', async () => {
      const wrapper = await openSheet()
      const body = query('[data-test="host-sheet-body"]')
      body.scrollTop = 120

      const move = drag(body, 0, 150)
      await flushPromises()

      expect(move.defaultPrevented).toBe(false)
      expect(isOpen(wrapper)).toBe(true)
    })
  })
})
