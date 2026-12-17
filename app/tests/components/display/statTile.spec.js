import { describe, expect, it } from 'vitest'
import { icons } from '@schwarzentracker/ui-kit'
import StatTile from '../../../src/components/display/statTile.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountTile = props => mountWithQuasar(StatTile, { props: { label: 'Sätze', value: '13', ...props } }).wrapper

describe('StatTile', () => {
  it('shows label and value without optional parts by default', () => {
    const wrapper = mountTile()

    expect(wrapper.find('[data-test="stat-tile-label"]').text()).toBe('Sätze')
    expect(wrapper.find('[data-test="stat-tile-value"]').text()).toBe('13')
    expect(wrapper.find('[data-test="stat-tile-unit"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="stat-tile-icon"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="stat-tile-description"]').exists()).toBe(false)
    expect(wrapper.classes()).not.toContain('stat-tile--wide')
    expect(wrapper.classes()).not.toContain('stat-tile--accent')
  })

  it('shows icon, unit and a numeric value', () => {
    const wrapper = mountTile({ label: 'Volumen', value: 0, unit: 'kg', icon: icons.tracker.weight, testId: 'volume' })

    expect(wrapper.find('[data-test="volume-icon"]').classes()).toContain(icons.tracker.weight)
    expect(wrapper.find('[data-test="volume-value"]').text()).toBe('0kg')
    expect(wrapper.find('[data-test="volume-unit"]').text()).toBe('kg')
  })

  it('renders the wide tile with a description and the accent value', () => {
    const wrapper = mountTile({ label: 'Dauer', value: '1:02:15', description: 'ohne Pausen', wide: true, accent: true })

    expect(wrapper.classes()).toContain('stat-tile--wide')
    expect(wrapper.classes()).toContain('stat-tile--accent')
    expect(wrapper.find('[data-test="stat-tile-description"]').text()).toBe('ohne Pausen')
  })
})
