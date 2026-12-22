import { describe, expect, it } from 'vitest'
import { h, nextTick } from 'vue'
import { UiAppFrame, UiAppPage } from '../../../src/components/surfaces/index.js'
import { UiNavPill } from '../../../src/components/navigation/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import pageSource from '../../../src/components/surfaces/uiAppPage.vue?raw'

const mountPage = (props, slots) => mountWithQuasar(UiAppPage, {
  props: { title: 'Training', ...props },
  slots: { default: '<p data-test="content">Inhalt</p>', ...slots }
}).wrapper

describe('UiAppPage', () => {
  it('renders title and content without subtitle or actions', () => {
    const wrapper = mountPage()

    expect(wrapper.find('main[data-test="ui-app-page"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Training')
    expect(wrapper.find('[data-test="ui-app-page-header-subtitle"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-app-page-header-start"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-app-page-header-end"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="content"]').text()).toBe('Inhalt')
    expect(wrapper.find('[data-test="ui-app-page-header-badges"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-app-page-floating"]').exists()).toBe(false)
  })

  it('renders the badges directly under the title', () => {
    const wrapper = mountPage({ testId: 'workout' }, {
      badges: '<span data-test="day">Tag A</span><span data-test="state">Läuft</span>'
    })

    const badges = wrapper.find('[data-test="workout-header-badges"]')
    expect(wrapper.find('[data-test="workout-header-title"]').element.parentElement.nextElementSibling).toBe(badges.element)
    expect(badges.findAll('span').map(badge => badge.text())).toEqual(['Tag A', 'Läuft'])
  })

  it('renders the floating slot after the content', () => {
    const wrapper = mountPage({ testId: 'workout' }, {
      floating: '<button data-test="timer">Pause 01:48</button>'
    })

    const floating = wrapper.find('[data-test="workout-floating"]')
    expect(floating.find('[data-test="timer"]').exists()).toBe(true)
    expect(wrapper.find('main').element.lastElementChild).toBe(floating.element)
  })

  it('keeps the floating slot sticky above the frame bottom inset and lets touches through around it', () => {
    expect(pageSource).toMatch(/position: sticky;\s+bottom: var\(--ui-app-frame-bottom-inset/)
    expect(pageSource).toMatch(/pointer-events: none;\s+> \* {\s+pointer-events: auto;/)
  })

  it('renders the subtitle and places actions at the header end', () => {
    const wrapper = mountPage({ subtitle: '3 Pläne', testId: 'plans' }, {
      actions: '<button data-test="add">Neu</button>'
    })

    expect(wrapper.find('[data-test="plans-header-subtitle"]').text()).toBe('3 Pläne')
    expect(wrapper.find('[data-test="plans-header-end"] [data-test="add"]').exists()).toBe(true)
  })

  it('places the search between title and actions in the title row', () => {
    const wrapper = mountPage({ testId: 'plans' }, {
      search: '<input data-test="find">',
      actions: '<button data-test="add">Neu</button>'
    })

    const search = wrapper.find('[data-test="plans-header-search"]')
    expect(search.find('[data-test="find"]').exists()).toBe(true)
    expect(search.element.previousElementSibling).toBe(wrapper.find('[data-test="plans-header-title"]').element)
    expect(search.element.nextElementSibling).toBe(wrapper.find('[data-test="plans-header-end"]').element)
  })

  it('places the start slot at the header start', () => {
    const wrapper = mountPage({}, { start: '<button data-test="back">Zurück</button>' })

    expect(wrapper.find('[data-test="ui-app-page-header-start"] [data-test="back"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-page-header-end"] [data-test="back"]').exists()).toBe(false)
  })

  const mountInFrame = (pageSlots, frameSlots = {}) => mountWithQuasar({
    render: () => h(UiAppFrame, null, {
      default: () => h(UiAppPage, { title: 'Übung' }, pageSlots),
      ...frameSlots
    })
  }).wrapper

  const navPill = () => h(UiNavPill, { items: [{ value: 'training', label: 'Training', icon: 'mdi-play' }] })

  it('keeps start and actions in the title row inside a frame without nav capsule', async () => {
    const wrapper = mountInFrame({
      start: () => h('button', { 'data-test': 'back' }, 'Zurück'),
      actions: () => h('button', { 'data-test': 'add' }, 'Neu')
    })
    await nextTick()

    expect(wrapper.find('[data-test="ui-app-page-header-start"] [data-test="back"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-page-header-end"] [data-test="add"]').exists()).toBe(true)
  })

  it('moves the start slot into the nav capsule while the frame shows one', async () => {
    const wrapper = mountInFrame({ start: () => h('button', { 'data-test': 'back' }, 'Zurück') }, { bottom: navPill })
    await nextTick()

    expect(wrapper.find('[data-test="ui-nav-pill-start"] [data-test="back"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-page-header-start"]').exists()).toBe(false)
  })

  it('shows the glass bar with small title and controls once the large title scrolled under it', async () => {
    const wrapper = mountInFrame({
      start: () => h('button', { 'data-test': 'back' }, 'Zurück'),
      actions: () => h('button', { 'data-test': 'add' }, 'Neu')
    })
    await nextTick()
    const bar = wrapper.find('[data-test="ui-app-page-bar"]')
    expect(bar.classes()).not.toContain('ui-app-page__bar--on')
    expect(bar.find('[data-test="add"]').exists()).toBe(false)

    window.dispatchEvent(new Event('scroll'))
    await nextTick()
    expect(bar.classes()).not.toContain('ui-app-page__bar--on')

    // jsdom has no layout, so the title height is 0 and any scrolled distance collapses
    Object.defineProperty(window, 'scrollY', { value: 120, configurable: true })
    window.dispatchEvent(new Event('scroll'))
    await nextTick()

    expect(bar.classes()).toContain('ui-app-page__bar--on')
    expect(bar.find('[data-test="ui-app-page-bar-title"]').text()).toBe('Übung')
    expect(bar.find('[data-test="back"]').exists()).toBe(true)
    expect(bar.find('[data-test="add"]').exists()).toBe(true)
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true })
    wrapper.unmount()
  })

  it('has no glass bar outside a frame', () => {
    expect(mountPage().find('[data-test="ui-app-page-bar"]').exists()).toBe(false)
  })

  it('leaves the top and bottom safe areas of the content to UiAppFrame and owns only the side insets', () => {
    const page = pageSource.match(/\n\.ui-app-page \{([^}]*)\}/)[1]

    expect(page).toContain('env(safe-area-inset-left)')
    expect(page).toContain('env(safe-area-inset-right)')
    expect(page).not.toContain('safe-area-inset-bottom')
    expect(page).not.toContain('safe-area-inset-top')
  })

  it('keeps the glass bar below the top safe area', () => {
    const bar = pageSource.match(/\n\.ui-app-page__bar \{([^}]*)\}/)[1]

    expect(bar).toContain('calc(env(safe-area-inset-top) + var(--ui-space-small))')
    expect(bar).not.toContain('gradient')
  })
})
