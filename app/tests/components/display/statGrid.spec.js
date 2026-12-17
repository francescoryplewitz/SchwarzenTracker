import { describe, expect, it } from 'vitest'
import StatGrid from '../../../src/components/display/statGrid.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('StatGrid', () => {
  it('renders the tiles of its slot', () => {
    const { wrapper } = mountWithQuasar(StatGrid, { slots: { default: '<div data-test="tile">Sätze</div>' } })

    expect(wrapper.attributes('data-test')).toBe('stat-grid')
    expect(wrapper.find('[data-test="tile"]').text()).toBe('Sätze')
  })
})
