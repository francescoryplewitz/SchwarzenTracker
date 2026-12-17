import { describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { UiAppFrame, UiAppPage } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import frameSource from '../../../src/components/surfaces/uiAppFrame.vue?raw'

// Returns the declarations of the style rule that starts a line with the given selector
const ruleBody = selector => frameSource.match(new RegExp(`(?:^|\\n)${selector} \\{([^}]*)\\}`))[1]

const mountFrame = (props, slots) => mountWithQuasar(UiAppFrame, {
  props,
  slots: { default: '<p data-test="page">Inhalt</p>', ...slots }
}).wrapper

const swipe = async (wrapper, from, to) => {
  const frame = wrapper.find('[data-test="ui-app-frame"]')
  await frame.trigger('touchstart', { touches: [{ clientX: from.x, clientY: from.y }] })
  await frame.trigger('touchend', { changedTouches: [{ clientX: to.x, clientY: to.y }] })
}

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

  it('emits edge-swipe for a swipe from the left edge on a page without start control', async () => {
    const wrapper = mountFrame()

    await swipe(wrapper, { x: 10, y: 300 }, { x: 120, y: 310 })

    expect(wrapper.emitted('edge-swipe')).toHaveLength(1)
  })

  it('ignores swipes that start away from the edge, are too short or mostly vertical', async () => {
    const wrapper = mountFrame()

    await swipe(wrapper, { x: 40, y: 300 }, { x: 200, y: 300 })
    await swipe(wrapper, { x: 10, y: 300 }, { x: 60, y: 300 })
    await swipe(wrapper, { x: 10, y: 300 }, { x: 110, y: 420 })

    expect(wrapper.emitted('edge-swipe')).toBeUndefined()
  })

  it('presses the start control of the page instead of emitting edge-swipe', async () => {
    const back = vi.fn()
    const { wrapper } = mountWithQuasar({
      render: () => h(UiAppFrame, null, {
        default: () => h(UiAppPage, { title: 'Übung' }, {
          start: () => h('button', { 'data-test': 'back', onClick: back }, 'Zurück')
        })
      })
    })
    await nextTick()

    await swipe(wrapper, { x: 5, y: 300 }, { x: 150, y: 300 })

    expect(back).toHaveBeenCalledTimes(1)
    expect(wrapper.findComponent(UiAppFrame).emitted('edge-swipe')).toBeUndefined()
  })

  it('does nothing on a page with an empty start slot', async () => {
    const { wrapper } = mountWithQuasar({
      render: () => h(UiAppFrame, null, {
        default: () => h(UiAppPage, { title: 'Reihenfolge' }, { start: () => [] })
      })
    })
    await nextTick()

    await swipe(wrapper, { x: 5, y: 300 }, { x: 150, y: 300 })

    expect(wrapper.findComponent(UiAppFrame).emitted('edge-swipe')).toBeUndefined()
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
