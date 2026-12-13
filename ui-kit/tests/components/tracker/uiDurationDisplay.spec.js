import { describe, expect, it } from 'vitest'
import { UiDurationDisplay } from '../../../src/components/tracker/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountDisplay = props => mountWithQuasar(UiDurationDisplay, {
  props: { duration: '0:24:37', pauseLabel: 'Pausieren', resumeLabel: 'Fortsetzen', ...props }
}).wrapper

describe('UiDurationDisplay', () => {
  it('shows the duration as timer, the subtitle and a pause button while running', () => {
    const wrapper = mountDisplay({ subtitle: '3 von 13 Sätzen' })

    const time = wrapper.find('[data-test="ui-duration-display-time"]')
    expect(time.text()).toBe('0:24:37')
    expect(time.attributes('role')).toBe('timer')
    expect(wrapper.find('[data-test="ui-duration-display-subtitle"]').text()).toBe('3 von 13 Sätzen')
    const toggle = wrapper.find('[data-test="ui-duration-display-toggle"]')
    expect(toggle.attributes('aria-label')).toBe('Pausieren')
    expect(toggle.find('.q-icon').classes()).toContain(icons.action.pause)
    expect(wrapper.classes()).not.toContain('ui-duration-display--paused')
  })

  it('renders no subtitle without one', () => {
    expect(mountDisplay().find('[data-test="ui-duration-display-subtitle"]').exists()).toBe(false)
  })

  it('uses the paused tone and a resume button while paused', () => {
    const wrapper = mountDisplay({ paused: true, testId: 'workout-duration' })

    expect(wrapper.classes()).toContain('ui-duration-display--paused')
    const toggle = wrapper.find('[data-test="workout-duration-toggle"]')
    expect(toggle.attributes('aria-label')).toBe('Fortsetzen')
    expect(toggle.find('.q-icon').classes()).toContain(icons.action.play)
  })

  it('emits toggle on the button', async () => {
    const wrapper = mountDisplay()

    await wrapper.find('[data-test="ui-duration-display-toggle"]').trigger('click')

    expect(wrapper.emitted('toggle')).toEqual([[]])
  })
})
