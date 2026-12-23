import { describe, expect, it, vi } from 'vitest'
import { h, nextTick } from 'vue'
import { UiActionBar } from '../../../src/components/navigation/index.js'
import { UiAppFrame, UiAppPage } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountBar = slots => mountWithQuasar(UiActionBar, { slots }).wrapper

const mountPage = async (props = {}) => {
  const back = vi.fn()
  const { wrapper } = mountWithQuasar({
    props: { bars: { type: Array, default: () => ['first'] } },
    render () {
      return h(UiAppFrame, null, {
        default: () => h(UiAppPage, { title: 'Plan' }, {
          start: () => h('button', { 'data-test': 'back', onClick: back }, 'Zurück'),
          floating: () => this.bars.map(testId => h(UiActionBar, { key: testId, testId }))
        })
      })
    }
  }, { props })
  await nextTick()
  return { wrapper, back }
}

describe('UiActionBar', () => {
  it('shows the main action and the icon action set apart by hairlines', () => {
    const wrapper = mountBar({ default: '<button data-test="main">Start</button>', action: '<button data-test="add">+</button>' })

    expect(wrapper.classes()).toEqual(expect.arrayContaining(['ui-glass', 'ui-action-bar--wide']))
    expect(wrapper.find('.ui-action-bar__main [data-test="main"]').exists()).toBe(true)
    expect(wrapper.find('.ui-action-bar__side [data-test="add"]').exists()).toBe(true)
    expect(wrapper.findAll('.ui-action-bar__rule')).toHaveLength(2)
  })

  it('has one hairline without an icon action', () => {
    expect(mountBar({ default: '<button>Start</button>' }).findAll('.ui-action-bar__rule')).toHaveLength(1)
  })

  it('shrinks to the start control without actions', () => {
    const wrapper = mountBar()

    expect(wrapper.classes()).not.toContain('ui-action-bar--wide')
    expect(wrapper.find('.ui-action-bar__rule').exists()).toBe(false)
  })

  it('takes the start control of the page, which the edge swipe still presses', async () => {
    const { wrapper, back } = await mountPage()

    expect(wrapper.find('[data-test="first-start"] [data-test="back"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-test="back"]')).toHaveLength(1)

    const frame = wrapper.find('[data-test="ui-app-frame"]')
    await frame.trigger('touchstart', { touches: [{ clientX: 5, clientY: 300 }] })
    await frame.trigger('touchend', { changedTouches: [{ clientX: 150, clientY: 300 }] })

    expect(back).toHaveBeenCalledTimes(1)
  })

  it('keeps the start cell of a newer bar when an older one leaves', async () => {
    const { wrapper } = await mountPage()

    await wrapper.setProps({ bars: ['first', 'second'] })
    await wrapper.setProps({ bars: ['second'] })
    await nextTick()

    expect(wrapper.find('[data-test="second-start"] [data-test="back"]').exists()).toBe(true)
  })

  it('returns the start control to the title row when the bar leaves', async () => {
    const { wrapper } = await mountPage()

    await wrapper.setProps({ bars: [] })
    await nextTick()

    expect(wrapper.find('[data-test="ui-app-page-header"] [data-test="back"]').exists()).toBe(true)
  })
})
