import { describe, expect, it } from 'vitest'
import { UiStatGrid } from '../../../src/components/data/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('UiStatGrid', () => {
  it('renders the tiles of its slot', () => {
    const { wrapper } = mountWithQuasar(UiStatGrid, { slots: { default: '<div data-test="tile">Sätze</div>' } })

    expect(wrapper.attributes('data-test')).toBe('ui-stat-grid')
    expect(wrapper.find('[data-test="tile"]').text()).toBe('Sätze')
  })
})
