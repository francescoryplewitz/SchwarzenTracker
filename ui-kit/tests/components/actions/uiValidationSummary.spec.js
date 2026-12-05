import { describe, expect, it } from 'vitest'
import { UiValidationSummary } from '../../../src/components/actions/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('UiValidationSummary', () => {
  it('lists all messages in a negative alert', () => {
    const { wrapper } = mountWithQuasar(UiValidationSummary, {
      props: {
        title: 'Eingaben konnten nicht gespeichert werden',
        messages: ['Name fehlt.', 'Gewicht ist zu hoch.']
      }
    })
    const items = wrapper.findAll('[data-test="ui-validation-summary-message"]')

    expect(wrapper.attributes('role')).toBe('alert')
    expect(wrapper.text()).toContain('Eingaben konnten nicht gespeichert werden')
    expect(items.map(item => item.text())).toEqual(['Name fehlt.', 'Gewicht ist zu hoch.'])
  })

  it('renders nothing without messages', () => {
    const { wrapper } = mountWithQuasar(UiValidationSummary, {
      props: { title: 'Fehler', messages: [] }
    })

    expect(wrapper.find('[data-test="ui-notice-banner"]').exists()).toBe(false)
  })
})
