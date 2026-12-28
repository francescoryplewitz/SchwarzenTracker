import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { UiAppFrame, UiAppPage } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import frameSource from '../../../src/components/surfaces/uiAppFrame.vue?raw'

// Returns the declarations of the style rule that starts a line with the given selector
const ruleBody = selector => frameSource.match(new RegExp(`(?:^|\\n)${selector} \\{([^}]*)\\}`))[1]

const mountFrame = (props, slots) => mountWithQuasar(UiAppFrame, {
  props,
  slots: { default: '<p data-test="page">Inhalt</p>', ...slots }
}).wrapper

const point = ({ x, y }) => ({ clientX: x, clientY: y })
const frameOf = wrapper => wrapper.find('[data-test="ui-app-frame"]')

const drag = async (wrapper, from, to) => {
  await frameOf(wrapper).trigger('touchstart', { touches: [point(from)] })
  const move = new Event('touchmove', { bubbles: true, cancelable: true })
  move.touches = [point(to)]
  frameOf(wrapper).element.dispatchEvent(move)
  await nextTick()
  return move
}

const swipe = async (wrapper, from, to) => {
  const move = await drag(wrapper, from, to)
  await frameOf(wrapper).trigger('touchend', { changedTouches: [point(to)] })
  await nextTick()
  return move
}

// Host with a real v-model, so the menu opens and closes like in the app
const MenuHost = defineComponent({
  components: { UiAppFrame },
  props: { locked: { type: Boolean, default: false } },
  setup: () => ({ open: ref(false) }),
  template: `
    <ui-app-frame :menu-open="open" menu-close-label="Menü schließen" @update:menu-open="open = !locked && $event">
      <template #menu><button data-test="menu-entry">Eintrag</button></template>
      <button data-test="open" @click="open = true">Menü</button>
    </ui-app-frame>
  `
})

const mountMenu = props => mountWithQuasar(MenuHost, { attachTo: document.body, props }).wrapper
const isOpen = wrapper => wrapper.find('[data-test="ui-app-frame-stage"]').attributes('inert') === 'true'
const progressOf = wrapper => frameOf(wrapper).element.style.getPropertyValue('--ui-app-frame-progress')
const isMenuVisible = wrapper => wrapper.find('[data-test="ui-app-frame-menu"]').isVisible()

describe('UiAppFrame', () => {
  it('renders the page without status or bottom slot by default', () => {
    const wrapper = mountFrame()

    expect(wrapper.find('[data-test="ui-app-frame-page"] [data-test="page"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-frame"]').classes()).not.toContain('ui-app-frame--bottom')
    expect(wrapper.find('[data-test="ui-app-frame-status"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-app-frame-bottom"]').exists()).toBe(false)
  })

  it('renders the status slot', () => {
    const wrapper = mountFrame({}, { status: '<span data-test="offline">Offline</span>' })

    expect(wrapper.find('[data-test="ui-app-frame-status"] [data-test="offline"]').exists()).toBe(true)
  })

  it('renders the bottom slot and reserves room for it', () => {
    const wrapper = mountFrame({}, { bottom: '<nav data-test="pill">Pille</nav>' })

    expect(wrapper.find('[data-test="ui-app-frame"]').classes()).toContain('ui-app-frame--bottom')
    expect(wrapper.find('[data-test="ui-app-frame-bottom"] [data-test="pill"]').exists()).toBe(true)
  })

  it('takes no touch without menu and start control', async () => {
    const wrapper = mountFrame()

    const move = await swipe(wrapper, { x: 10, y: 300 }, { x: 120, y: 310 })

    expect(move.defaultPrevented).toBe(false)
  })

  describe('Menu', () => {
    afterEach(() => {
      vi.useRealTimers()
    })

    it.each([
      ['at the edge', { x: 2, y: 300 }, { x: 60, y: 300 }],
      ['up to 32px beside it', { x: 32, y: 300 }, { x: 82, y: 300 }],
      ['slanted', { x: 10, y: 300 }, { x: 100, y: 370 }]
    ])('opens with a swipe that starts %s and stops the page from scrolling', async (_, from, to) => {
      const wrapper = mountMenu()

      const move = await swipe(wrapper, from, to)

      expect(move.defaultPrevented).toBe(true)
      expect(isOpen(wrapper)).toBe(true)
      expect(progressOf(wrapper)).toBe('1')
    })

    it.each([
      ['start away from the edge', { x: 40, y: 300 }, { x: 200, y: 300 }],
      ['are mostly vertical', { x: 10, y: 300 }, { x: 110, y: 420 }],
      ['go to the left', { x: 30, y: 300 }, { x: 0, y: 300 }]
    ])('ignores swipes that %s', async (_, from, to) => {
      const wrapper = mountMenu()

      const move = await swipe(wrapper, from, to)

      expect(move.defaultPrevented).toBe(false)
      expect(isMenuVisible(wrapper)).toBe(false)
    })

    it('stops the page from scrolling with the first sideways movement, before the swipe is certain', async () => {
      const wrapper = mountMenu()

      const move = await drag(wrapper, { x: 10, y: 300 }, { x: 13, y: 301 })

      expect(move.defaultPrevented).toBe(true)
      expect(isMenuVisible(wrapper)).toBe(false)
    })

    it('follows the finger and slides back after a short swipe', async () => {
      vi.useFakeTimers()
      const wrapper = mountMenu()

      await drag(wrapper, { x: 0, y: 300 }, { x: 34, y: 300 })
      expect(progressOf(wrapper)).toBe('0.125')
      expect(frameOf(wrapper).classes()).toContain('ui-app-frame--dragging')
      expect(isMenuVisible(wrapper)).toBe(true)
      await frameOf(wrapper).trigger('touchend', { changedTouches: [point({ x: 34, y: 300 })] })
      await nextTick()

      expect(progressOf(wrapper)).toBe('0')
      expect(isOpen(wrapper)).toBe(false)
      vi.runAllTimers()
      await nextTick()
      expect(isMenuVisible(wrapper)).toBe(false)
      expect(wrapper.find('[data-test="ui-app-frame-close"]').exists()).toBe(false)
    })

    it('slides back when the system takes over the touch', async () => {
      const wrapper = mountMenu()

      await drag(wrapper, { x: 0, y: 300 }, { x: 200, y: 300 })
      await frameOf(wrapper).trigger('touchcancel')

      expect(progressOf(wrapper)).toBe('0')
      expect(isOpen(wrapper)).toBe(false)
    })

    it('goes on with the first finger when a second one touches', async () => {
      const wrapper = mountMenu()

      await drag(wrapper, { x: 0, y: 300 }, { x: 100, y: 300 })
      await frameOf(wrapper).trigger('touchstart', { touches: [point({ x: 100, y: 300 }), point({ x: 200, y: 500 })] })
      await frameOf(wrapper).trigger('touchend', { changedTouches: [point({ x: 100, y: 300 })] })
      await nextTick()

      expect(isOpen(wrapper)).toBe(true)
      expect(progressOf(wrapper)).toBe('1')
    })

    it('slides back with the next touch when the end of a swipe is missing', async () => {
      const wrapper = mountMenu()

      await drag(wrapper, { x: 0, y: 300 }, { x: 100, y: 300 })
      await frameOf(wrapper).trigger('touchstart', { touches: [point({ x: 200, y: 300 })] })

      expect(progressOf(wrapper)).toBe('0')
    })

    it('slides back when the parent keeps the menu closed', async () => {
      const wrapper = mountMenu({ locked: true })

      await swipe(wrapper, { x: 0, y: 300 }, { x: 200, y: 300 })
      await nextTick()

      expect(progressOf(wrapper)).toBe('0')
    })

    it('ignores a cancelled touch that was no swipe', async () => {
      const wrapper = mountMenu()

      await frameOf(wrapper).trigger('touchcancel')

      expect(isMenuVisible(wrapper)).toBe(false)
    })

    it('moves the focus into the menu and makes the page inert', async () => {
      const wrapper = mountMenu()

      await wrapper.find('[data-test="open"]').trigger('click')
      await nextTick()

      expect(document.activeElement).toBe(wrapper.find('[data-test="ui-app-frame-menu"]').element)
      expect(wrapper.find('[data-test="ui-app-frame-stage"]').attributes('inert')).toBe('true')
      expect(wrapper.find('[data-test="ui-app-frame-close"]').attributes('aria-label')).toBe('Menü schließen')
    })

    it.each([
      ['a tap on the page', wrapper => wrapper.find('[data-test="ui-app-frame-close"]').trigger('click')],
      ['Escape', wrapper => wrapper.find('[data-test="menu-entry"]').trigger('keydown', { key: 'Escape' })],
      ['a swipe to the left', wrapper => swipe(wrapper, { x: 250, y: 300 }, { x: 200, y: 310 })]
    ])('closes with %s', async (_, close) => {
      const wrapper = mountMenu()
      await wrapper.find('[data-test="open"]').trigger('click')

      await close(wrapper)
      await nextTick()

      expect(isOpen(wrapper)).toBe(false)
    })

    it('stays open after a short swipe to the left', async () => {
      const wrapper = mountMenu()
      await wrapper.find('[data-test="open"]').trigger('click')

      await swipe(wrapper, { x: 250, y: 300 }, { x: 210, y: 300 })

      expect(isOpen(wrapper)).toBe(true)
      expect(progressOf(wrapper)).toBe('1')
    })
  })

  it('presses the start control of the page during the swipe', async () => {
    const back = vi.fn()
    const { wrapper } = mountWithQuasar({
      render: () => h(UiAppFrame, null, {
        default: () => h(UiAppPage, { title: 'Übung' }, {
          start: () => h('button', { 'data-test': 'back', onClick: back }, 'Zurück')
        })
      })
    })
    await nextTick()

    await swipe(wrapper, { x: 5, y: 300 }, { x: 40, y: 300 })
    expect(back).not.toHaveBeenCalled()
    await drag(wrapper, { x: 5, y: 300 }, { x: 60, y: 300 })

    expect(back).toHaveBeenCalledTimes(1)
  })

  it('opens no menu on a page with an empty start slot', async () => {
    const { wrapper } = mountWithQuasar({
      render: () => h(UiAppFrame, null, {
        default: () => h(UiAppPage, { title: 'Reihenfolge' }, { start: () => [] })
      })
    })
    await nextTick()

    const move = await swipe(wrapper, { x: 5, y: 300 }, { x: 150, y: 300 })

    expect(move.defaultPrevented).toBe(true)
  })

  it('pads the page with the top and bottom safe areas', () => {
    const page = ruleBody('\\.ui-app-frame__page')

    expect(page).toContain('padding-top: calc(env(safe-area-inset-top)')
    expect(page).toContain('padding-bottom: env(safe-area-inset-bottom)')
    expect(ruleBody('\\.ui-app-frame--bottom \\.ui-app-frame__page')).toContain('padding-bottom: calc(env(safe-area-inset-bottom)')
  })

  it('sets the bottom inset for floating page content above the safe area and, when used, above the pill', () => {
    expect(ruleBody('\\.ui-app-frame')).toContain('--ui-app-frame-bottom-inset: calc(env(safe-area-inset-bottom) + var(--ui-space-small));')
    expect(ruleBody('\\.ui-app-frame--bottom')).toContain('--ui-app-frame-bottom-inset: calc(env(safe-area-inset-bottom) + var(--ui-space-small) + 64px + var(--ui-space-small));')
  })
})
