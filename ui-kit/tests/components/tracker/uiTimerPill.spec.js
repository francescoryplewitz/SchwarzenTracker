import { describe, expect, it } from 'vitest'
import { UiTimerPill } from '../../../src/components/tracker/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountPill = props => mountWithQuasar(UiTimerPill, {
  props: { remainingSeconds: 45, totalSeconds: 120, label: 'Pause', ...props }
}).wrapper

describe('UiTimerPill', () => {
  it('shows the label and the remaining time as mm:ss on a liquid glass pill', () => {
    const wrapper = mountPill()
    const pill = wrapper.find('[data-test="ui-timer-pill"]')

    expect(pill.classes()).toContain('ui-glass--liquid')
    expect(pill.text()).toContain('Pause')
    expect(wrapper.find('[data-test="ui-timer-pill-value"]').text()).toBe('00:45')
  })

  it('sets the mini ring progress from remaining and total seconds', () => {
    const wrapper = mountPill({ remainingSeconds: 30 })
    const progress = wrapper.find('[data-test="ui-timer-pill-progress"]')
    const circumference = 2 * Math.PI * 9.5

    expect(Number(progress.attributes('stroke-dashoffset'))).toBeCloseTo(circumference * 0.75, 6)
  })

  it('emits click when tapped', async () => {
    const wrapper = mountPill()

    await wrapper.find('[data-test="ui-timer-pill"]').trigger('click')

    expect(wrapper.emitted('click')).toHaveLength(1)
  })
})
