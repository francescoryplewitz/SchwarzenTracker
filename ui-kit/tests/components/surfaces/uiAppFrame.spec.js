import { describe, expect, it } from 'vitest'
import { defineComponent, h, nextTick, ref } from 'vue'
import { UiAppFrame } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import frameSource from '../../../src/components/surfaces/uiAppFrame.vue?raw'

// Returns the declarations of the style rule that starts a line with the given selector
const ruleBody = selector => frameSource.match(new RegExp(`(?:^|\\n)${selector} \\{([^}]*)\\}`))[1]

const mountFrame = (props, slots) => mountWithQuasar(UiAppFrame, {
  props,
  slots: { default: '<p data-test="page">Inhalt</p>', ...slots }
}).wrapper

describe('UiAppFrame', () => {
  it('renders the page without header padding or bottom slot by default', () => {
    const wrapper = mountFrame()
    const frame = wrapper.find('[data-test="ui-app-frame"]')

    expect(wrapper.find('[data-test="ui-app-frame-page"] [data-test="page"]').exists()).toBe(true)
    expect(frame.classes()).not.toContain('ui-app-frame--header')
    expect(frame.classes()).not.toContain('ui-app-frame--bottom')
    expect(wrapper.find('[data-test="ui-app-frame-bottom"]').exists()).toBe(false)
  })

  it('places start, center and end slots in the header grid', () => {
    const wrapper = mountFrame({}, {
      start: '<button data-test="menu">Menü</button>',
      center: '<span data-test="status">Offline</span>',
      end: '<button data-test="add">Neu</button>'
    })

    expect(wrapper.find('[data-test="ui-app-frame"]').classes()).toContain('ui-app-frame--header')
    expect(wrapper.find('[data-test="ui-app-frame-start"] [data-test="menu"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-frame-center"] [data-test="status"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-frame-end"] [data-test="add"]').exists()).toBe(true)
  })

  it('treats a single header slot as a filled header', () => {
    const wrapper = mountFrame({ testId: 'shell' }, { center: '<span>Offline</span>' })

    expect(wrapper.find('[data-test="shell"]').classes()).toContain('ui-app-frame--header')
    expect(wrapper.find('[data-test="shell-center"]').text()).toBe('Offline')
  })

  it('updates header and bottom state when the slots appear after mount', async () => {
    const shown = ref(false)
    const FrameHost = defineComponent({
      name: 'FrameHost',
      render: () => h(UiAppFrame, null, shown.value
        ? { start: () => h('button', 'Menü'), bottom: () => h('nav', 'Pille'), default: () => h('p', 'Inhalt') }
        : { default: () => h('p', 'Inhalt') })
    })
    const { wrapper } = mountWithQuasar(FrameHost)
    const frame = wrapper.find('[data-test="ui-app-frame"]')
    expect(frame.classes()).not.toContain('ui-app-frame--header')

    shown.value = true
    await nextTick()

    expect(frame.classes()).toContain('ui-app-frame--header')
    expect(frame.classes()).toContain('ui-app-frame--bottom')
  })

  it('renders the bottom slot and reserves room for it', () => {
    const wrapper = mountFrame({}, { bottom: '<nav data-test="pill">Pille</nav>' })

    expect(wrapper.find('[data-test="ui-app-frame"]').classes()).toContain('ui-app-frame--bottom')
    expect(wrapper.find('[data-test="ui-app-frame-bottom"] [data-test="pill"]').exists()).toBe(true)
  })

  it('always pads the page with the top and bottom safe areas, also without header and bottom slots', () => {
    const page = ruleBody('\\.ui-app-frame__page')

    expect(page).toContain('padding-top: calc(env(safe-area-inset-top)')
    expect(page).toContain('padding-bottom: env(safe-area-inset-bottom)')
  })

  // jsdom does not hit-test, so the touch rule is checked in the style source
  it('lets touches through the header except on the slotted controls', () => {
    expect(frameSource).toMatch(/\n {2}> \* > \* \{\s*pointer-events: auto;/)
    expect(frameSource).not.toMatch(/\n {2}> \* \{\s*pointer-events: auto;/)
  })

  it('keeps both safe areas when header and bottom slots are used', () => {
    expect(ruleBody('\\.ui-app-frame--header \\.ui-app-frame__page')).toContain('padding-top: calc(env(safe-area-inset-top)')
    expect(ruleBody('\\.ui-app-frame--bottom \\.ui-app-frame__page')).toContain('padding-bottom: calc(env(safe-area-inset-bottom)')
  })

  it('sets the bottom inset for floating page content above the safe area and, when used, above the pill', () => {
    expect(ruleBody('\\.ui-app-frame')).toContain('--ui-app-frame-bottom-inset: calc(env(safe-area-inset-bottom) + var(--ui-space-3));')
    expect(ruleBody('\\.ui-app-frame--bottom')).toContain('--ui-app-frame-bottom-inset: calc(env(safe-area-inset-bottom) + var(--ui-space-3) + 64px + var(--ui-space-3));')
  })
})
