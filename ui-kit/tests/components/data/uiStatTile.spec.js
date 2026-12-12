import { describe, expect, it } from 'vitest'
import { UiStatTile } from '../../../src/components/data/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountTile = props => mountWithQuasar(UiStatTile, { props: { label: 'Sätze', value: '13', ...props } }).wrapper

describe('UiStatTile', () => {
  it('shows label and value without optional parts by default', () => {
    const wrapper = mountTile()

    expect(wrapper.find('[data-test="ui-stat-tile-label"]').text()).toBe('Sätze')
    expect(wrapper.find('[data-test="ui-stat-tile-value"]').text()).toBe('13')
    expect(wrapper.find('[data-test="ui-stat-tile-unit"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-stat-tile-icon"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-stat-tile-description"]').exists()).toBe(false)
    expect(wrapper.classes()).not.toContain('ui-stat-tile--wide')
    expect(wrapper.classes()).not.toContain('ui-stat-tile--accent')
  })

  it('shows icon, unit and a numeric value', () => {
    const wrapper = mountTile({ label: 'Volumen', value: 0, unit: 'kg', icon: icons.tracker.weight, testId: 'volume' })

    expect(wrapper.find('[data-test="volume-icon"]').classes()).toContain(icons.tracker.weight)
    expect(wrapper.find('[data-test="volume-value"]').text()).toBe('0kg')
    expect(wrapper.find('[data-test="volume-unit"]').text()).toBe('kg')
  })

  it('renders the wide tile with a description and the accent value', () => {
    const wrapper = mountTile({ label: 'Dauer', value: '1:02:15', description: 'ohne Pausen', wide: true, accent: true })

    expect(wrapper.classes()).toContain('ui-stat-tile--wide')
    expect(wrapper.classes()).toContain('ui-stat-tile--accent')
    expect(wrapper.find('[data-test="ui-stat-tile-description"]').text()).toBe('ohne Pausen')
  })
})
