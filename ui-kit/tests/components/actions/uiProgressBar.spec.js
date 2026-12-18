import { describe, expect, it } from 'vitest'
import { UiProgressBar } from '../../../src/components/actions/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountBar = props => mountWithQuasar(UiProgressBar, {
  props: { value: 3, max: 12, label: 'Sätze', ...props }
}).wrapper

describe('UiProgressBar', () => {
  it('shows the share of the maximum as a named progress bar', () => {
    const wrapper = mountBar()

    expect(wrapper.attributes()).toMatchObject({
      role: 'progressbar',
      'aria-label': 'Sätze',
      'aria-valuemin': '0',
      'aria-valuemax': '12',
      'aria-valuenow': '3'
    })
    expect(wrapper.find('[data-test="ui-progress-bar-fill"]').element.style.width).toBe('25%')
    expect(wrapper.classes()).not.toContain('ui-progress-bar--muted')
  })

  it('shows an empty bar when the maximum is 0', () => {
    const wrapper = mountBar({ value: 0, max: 0, testId: 'sets' })

    expect(wrapper.attributes('aria-valuemax')).toBe('0')
    expect(wrapper.find('[data-test="sets-fill"]').element.style.width).toBe('0%')
  })

  it('marks a muted bar', () => {
    expect(mountBar({ muted: true }).classes()).toContain('ui-progress-bar--muted')
  })
})
