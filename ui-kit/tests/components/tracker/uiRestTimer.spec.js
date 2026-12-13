import { describe, expect, it } from 'vitest'
import { UiRestTimer } from '../../../src/components/tracker/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const labels = {
  label: 'Satzpause',
  totalLabel: 'von',
  minusLabel: '−15 s',
  plusLabel: '+15 s',
  skipLabel: 'Überspringen',
  pauseLabel: 'Pausieren',
  resumeLabel: 'Fortsetzen'
}

const mountTimer = props => mountWithQuasar(UiRestTimer, {
  props: { remainingSeconds: 84, totalSeconds: 120, running: true, ...labels, ...props }
}).wrapper

const circumference = 2 * Math.PI * 26

describe('UiRestTimer', () => {
  it('shows the remaining time as mm:ss, the eyebrow label and the total', () => {
    const wrapper = mountTimer()

    expect(wrapper.find('[data-test="ui-rest-timer-value"]').text()).toBe('01:24')
    expect(wrapper.find('.ui-eyebrow').text()).toBe('Satzpause')
    expect(wrapper.find('[data-test="ui-rest-timer-total"]').text()).toBe('von 2:00')
  })

  it('keeps two minute digits for times of ten minutes and more', () => {
    const wrapper = mountTimer({ remainingSeconds: 605, totalSeconds: 900 })

    expect(wrapper.find('[data-test="ui-rest-timer-value"]').text()).toBe('10:05')
  })

  it('renders the floating card as liquid glass', () => {
    const wrapper = mountTimer()

    expect(wrapper.find('[data-test="ui-rest-timer"]').classes()).toContain('ui-glass--liquid')
  })

  it.each([
    [120, 0],
    [60, circumference / 2],
    [0, circumference]
  ])('sets the ring progress for %i of 120 seconds', (remainingSeconds, offset) => {
    const wrapper = mountTimer({ remainingSeconds })
    const progress = wrapper.find('[data-test="ui-rest-timer-progress"]')

    expect(Number(progress.attributes('stroke-dasharray'))).toBeCloseTo(circumference, 6)
    expect(Number(progress.attributes('stroke-dashoffset'))).toBeCloseTo(offset, 6)
  })

  it('emits pause from the ring while running', async () => {
    const wrapper = mountTimer()
    const toggle = wrapper.find('[data-test="ui-rest-timer-toggle"]')

    expect(toggle.attributes('aria-label')).toBe('Pausieren')
    expect(toggle.find('.q-icon').classes()).toContain(icons.action.pause)

    await toggle.trigger('click')

    expect(wrapper.emitted('pause')).toHaveLength(1)
    expect(wrapper.emitted('resume')).toBeUndefined()
  })

  it('emits resume from the ring while paused', async () => {
    const wrapper = mountTimer({ running: false })
    const toggle = wrapper.find('[data-test="ui-rest-timer-toggle"]')

    expect(toggle.attributes('aria-label')).toBe('Fortsetzen')
    expect(toggle.find('.q-icon').classes()).toContain(icons.action.play)

    await toggle.trigger('click')

    expect(wrapper.emitted('resume')).toHaveLength(1)
    expect(wrapper.emitted('pause')).toBeUndefined()
  })

  it('emits adjust with -15 and +15 seconds', async () => {
    const wrapper = mountTimer()

    await wrapper.find('[data-test="ui-rest-timer-minus"]').trigger('click')
    await wrapper.find('[data-test="ui-rest-timer-plus"]').trigger('click')

    expect(wrapper.find('[data-test="ui-rest-timer-minus"]').text()).toBe('−15 s')
    expect(wrapper.find('[data-test="ui-rest-timer-plus"]').text()).toBe('+15 s')
    expect(wrapper.emitted('adjust')).toEqual([[-15], [15]])
  })

  it('emits skip from the primary skip button', async () => {
    const wrapper = mountTimer()
    const skip = wrapper.find('[data-test="ui-rest-timer-skip"]')

    expect(skip.text()).toContain('Überspringen')
    expect(skip.classes()).toContain('ui-action-button--primary')
    expect(skip.find('.q-btn__content').element.lastElementChild.classList).toContain(icons.action.skip)

    await skip.trigger('click')

    expect(wrapper.emitted('skip')).toHaveLength(1)
  })
})
