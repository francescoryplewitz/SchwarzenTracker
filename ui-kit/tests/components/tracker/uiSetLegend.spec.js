import { describe, expect, it } from 'vitest'
import { UiSetLegend } from '../../../src/components/tracker/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('UiSetLegend', () => {
  it('shows the sample value in the prefilled and the entered style with its label', () => {
    const { wrapper } = mountWithQuasar(UiSetLegend, {
      props: { sample: '80', prefilledLabel: 'vorbelegt (letztes Workout)', enteredLabel: 'eingetragen' }
    })

    const prefilled = wrapper.find('[data-test="ui-set-legend-prefilled"]')
    const entered = wrapper.find('[data-test="ui-set-legend-entered"]')
    expect(prefilled.text()).toBe('80vorbelegt (letztes Workout)')
    expect(prefilled.find('.ui-set-legend__sample').classes()).toContain('ui-set-legend__sample--prefilled')
    expect(entered.text()).toBe('80eingetragen')
    expect(entered.find('.ui-set-legend__sample').classes()).toContain('ui-set-legend__sample--entered')
  })
})
