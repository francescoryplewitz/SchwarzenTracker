import { describe, expect, it } from 'vitest'
import { h, nextTick, ref } from 'vue'
import { UiAppFrame, UiAppPage } from '../../../src/components/surfaces/index.js'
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
  })

  it('renders the subtitle and places actions at the header end', () => {
    const wrapper = mountPage({ subtitle: '3 Pläne', testId: 'plans' }, {
      actions: '<button data-test="add">Neu</button>'
    })

    expect(wrapper.find('[data-test="plans-header-subtitle"]').text()).toBe('3 Pläne')
    expect(wrapper.find('[data-test="plans-header-end"] [data-test="add"]').exists()).toBe(true)
  })

  it('places the start slot at the header start', () => {
    const wrapper = mountPage({}, { start: '<button data-test="back">Zurück</button>' })

    expect(wrapper.find('[data-test="ui-app-page-header-start"] [data-test="back"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-page-header-end"] [data-test="back"]').exists()).toBe(false)
  })

  it('moves start and actions into the frame header and hides the frame start meanwhile', async () => {
    const showPage = ref(true)
    const shell = {
      render: () => h(UiAppFrame, null, {
        start: () => h('button', { 'data-test': 'menu' }, 'Menü'),
        default: () => showPage.value && h(UiAppPage, { title: 'Übung' }, {
          start: () => h('button', { 'data-test': 'back' }, 'Zurück'),
          actions: () => h('button', { 'data-test': 'add' }, 'Neu')
        })
      })
    }
    const wrapper = mountWithQuasar(shell).wrapper
    await nextTick()

    expect(wrapper.find('[data-test="ui-app-frame-start"] [data-test="back"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-frame-start"] [data-test="menu"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-app-frame-end"] [data-test="add"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-page-header-start"]').exists()).toBe(false)

    showPage.value = false
    await nextTick()

    expect(wrapper.find('[data-test="ui-app-frame-start"] [data-test="menu"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-frame-start"] [data-test="back"]').exists()).toBe(false)
  })

  it('keeps the frame start when the page has only actions and survives frame re-renders', async () => {
    const status = ref('Offline')
    const shell = {
      render: () => h(UiAppFrame, null, {
        start: () => h('button', { 'data-test': 'menu' }, 'Menü'),
        center: () => h('span', { 'data-test': 'status' }, status.value),
        default: () => h(UiAppPage, { title: 'Übungen' }, {
          actions: () => h('button', { 'data-test': 'add' }, 'Neu')
        })
      })
    }
    const wrapper = mountWithQuasar(shell).wrapper
    await nextTick()

    expect(wrapper.find('[data-test="ui-app-frame-start"] [data-test="menu"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-app-frame-end"] [data-test="add"]').exists()).toBe(true)

    status.value = 'Online'
    await nextTick()

    expect(wrapper.find('[data-test="status"]').text()).toBe('Online')
    expect(wrapper.findAll('[data-test="ui-app-frame-end"] [data-test="add"]')).toHaveLength(1)
  })

  it('leaves the top and bottom safe areas to UiAppFrame and owns only the side insets', () => {
    expect(pageSource).toContain('env(safe-area-inset-left)')
    expect(pageSource).toContain('env(safe-area-inset-right)')
    expect(pageSource).not.toContain('safe-area-inset-bottom')
    expect(pageSource).not.toContain('safe-area-inset-top')
  })
})
