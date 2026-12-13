import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { UiToast } from '../../../src/components/actions/index.js'
import { UiAppFrame } from '../../../src/components/surfaces/index.js'
import { useUiToast } from '../../../src/composables/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const toast = useUiToast()

// Fake timers would hold the leave transition; the stub renders the toast directly
const stubs = { transition: true }
const mountToast = () => mountWithQuasar(UiToast, { global: { stubs } }).wrapper

const shown = async (wrapper, options) => {
  toast.show(options)
  await wrapper.vm.$nextTick()
}

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  toast.hide()
  vi.useRealTimers()
})

describe('UiToast', () => {
  it('keeps an empty polite live region while no toast shows', () => {
    const wrapper = mountToast()
    const region = wrapper.find('[data-test="ui-toast-region"]')

    expect(region.attributes('role')).toBe('status')
    expect(region.attributes('aria-live')).toBe('polite')
    expect(wrapper.find('[data-test="ui-toast"]').exists()).toBe(false)
  })

  it('shows text, icon and action and runs the action once, then closes', async () => {
    const wrapper = mountToast()
    const onAction = vi.fn()

    await shown(wrapper, { message: 'Bankdrücken auf Platz 2', actionLabel: 'Rückgängig', onAction, icon: icons.status.positive })

    expect(wrapper.find('[data-test="ui-toast-message"]').text()).toBe('Bankdrücken auf Platz 2')
    expect(wrapper.find('[data-test="ui-toast-icon"]').classes()).toContain(icons.status.positive)
    await wrapper.find('[data-test="ui-toast-action"]').trigger('click')

    expect(onAction).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-test="ui-toast"]').exists()).toBe(false)
  })

  it('renders only the text without icon and action', async () => {
    const wrapper = mountToast()

    await shown(wrapper, { message: 'Gespeichert' })

    expect(wrapper.find('[data-test="ui-toast-message"]').text()).toBe('Gespeichert')
    expect(wrapper.find('[data-test="ui-toast-icon"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-toast-action"]').exists()).toBe(false)
  })

  it('closes itself after 5 seconds or the given timeout', async () => {
    const wrapper = mountToast()

    await shown(wrapper, { message: 'Gespeichert' })
    vi.advanceTimersByTime(4999)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-test="ui-toast"]').exists()).toBe(true)
    vi.advanceTimersByTime(1)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-test="ui-toast"]').exists()).toBe(false)

    await shown(wrapper, { message: 'Kurz', timeout: 1000 })
    vi.advanceTimersByTime(1000)
    await wrapper.vm.$nextTick()
    expect(wrapper.find('[data-test="ui-toast"]').exists()).toBe(false)
  })

  it('replaces the shown toast and restarts the timer', async () => {
    const wrapper = mountToast()

    await shown(wrapper, { message: 'Seitheben auf Platz 1' })
    vi.advanceTimersByTime(4000)
    await shown(wrapper, { message: 'Seitheben auf Platz 2' })
    vi.advanceTimersByTime(4000)
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[data-test="ui-toast-message"]').text()).toBe('Seitheben auf Platz 2')
  })

  it('closes through hide', async () => {
    const wrapper = mountToast()

    await shown(wrapper, { message: 'Gespeichert' })
    toast.hide()
    await wrapper.vm.$nextTick()

    expect(wrapper.find('[data-test="ui-toast"]').exists()).toBe(false)
  })

  it('sits inside the app frame next to the page', async () => {
    const wrapper = mountWithQuasar(UiAppFrame, {
      global: { components: { UiToast }, stubs },
      slots: { default: '<ui-toast />', bottom: '<nav>Pill</nav>' }
    }).wrapper

    await shown(wrapper, { message: 'Gespeichert' })

    expect(wrapper.find('.ui-app-frame--bottom [data-test="ui-toast"]').exists()).toBe(true)
  })
})
