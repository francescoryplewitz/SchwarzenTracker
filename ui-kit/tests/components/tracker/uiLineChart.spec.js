import { describe, expect, it } from 'vitest'
import { UiLineChart } from '../../../src/components/tracker/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const xLabels = ['10.09.', '17.09.', '24.09.', '01.10.', '08.10.', '15.10.', '22.10.', '29.10.', '05.11.', '12.11.']
const topSet = [72.5, 75, 75, 77.5, 77.5, 80, 77.5, 80, 82.5, 85]
const e1rm = [88, 91, 92, 94, 95, 97, 96, 99, 101, 102]

const toPoints = values => values.map((y, x) => ({ x, y }))

const series = [
  { key: 'top', label: 'Top-Satz', points: toPoints(topSet), style: 'solid' },
  // e1RM has no value in the last week
  { key: 'e1rm', label: 'e1RM', points: toPoints(e1rm.slice(0, 9)), style: 'dashed' }
]

const mountChart = props => mountWithQuasar(UiLineChart, {
  props: {
    series,
    xLabels,
    yUnit: 'kg',
    valueFormatter: value => value.toLocaleString('de-DE'),
    emptyText: 'Noch keine Daten',
    ariaLabel: 'Bankdrücken, Gewicht von 80 auf 85 kg gestiegen',
    ...props
  }
}).wrapper

describe('UiLineChart', () => {
  it('renders one path per series with the first in accent and dashed style', () => {
    const wrapper = mountChart()
    const lines = wrapper.findAll('[data-test="ui-line-chart-line"]')

    expect(lines).toHaveLength(2)
    expect(lines[0].attributes('d')).toMatch(/^M30,\S+( L\S+){9}$/)
    expect(lines[0].classes()).toEqual(expect.arrayContaining(['ui-line-chart--accent', 'ui-line-chart--solid']))
    expect(lines[1].attributes('d')).toMatch(/^M30,\S+( L\S+){8}$/)
    expect(lines[1].classes()).toEqual(expect.arrayContaining(['ui-line-chart--muted', 'ui-line-chart--dashed']))
  })

  it('exposes the chart as image with the summary as accessible name', () => {
    const svg = mountChart().find('[data-test="ui-line-chart-svg"]')

    expect(svg.attributes('role')).toBe('img')
    expect(svg.attributes('aria-label')).toBe('Bankdrücken, Gewicht von 80 auf 85 kg gestiegen')
  })

  it('shows a legend entry per series', () => {
    const wrapper = mountChart()

    expect(wrapper.findAll('[data-test="ui-line-chart-legend-item"]').map(item => item.text())).toEqual(['Top-Satz', 'e1RM'])
  })

  it('draws nice y ticks with the value formatter and thinned x labels', () => {
    const wrapper = mountChart()

    expect(wrapper.findAll('[data-test="ui-line-chart-tick"]').map(tick => tick.text())).toEqual(['70', '80', '90', '100', '110'])
    expect(wrapper.findAll('[data-test="ui-line-chart-x-label"]').map(label => label.text()))
      .toEqual(['10.09.', '24.09.', '08.10.', '22.10.', '05.11.'])
  })

  it('emits update:selectedIndex when an x slot is tapped', async () => {
    const wrapper = mountChart()

    expect(wrapper.find('[data-test="ui-line-chart-tooltip"]').exists()).toBe(false)

    await wrapper.find('[data-test="ui-line-chart-slot-4"]').trigger('click')

    expect(wrapper.emitted('update:selectedIndex')).toEqual([[4]])
  })

  it('shows guide line, selected dots and a centred tooltip for the selected index', async () => {
    const wrapper = mountChart({ selectedIndex: 4 })
    const tooltip = wrapper.find('[data-test="ui-line-chart-tooltip"]')

    expect(wrapper.find('[data-test="ui-line-chart-guide"]').exists()).toBe(true)
    expect(wrapper.findAll('[data-test="ui-line-chart-selected-dot"]')).toHaveLength(2)
    expect(tooltip.text()).toContain('08.10.')
    expect(tooltip.text()).toContain('77,5 kg')
    expect(tooltip.text()).toContain('95 kg')
    expect(tooltip.classes()).toContain('ui-line-chart__tooltip--center')
  })

  it('only lists series with a value at the selected index and anchors the tooltip at the end', () => {
    const wrapper = mountChart({ selectedIndex: 9 })
    const tooltip = wrapper.find('[data-test="ui-line-chart-tooltip"]')

    expect(tooltip.text()).toContain('12.11.')
    expect(tooltip.text()).toContain('85 kg')
    expect(tooltip.text()).not.toContain('102')
    expect(wrapper.findAll('[data-test="ui-line-chart-selected-dot"]')).toHaveLength(1)
    expect(tooltip.classes()).toContain('ui-line-chart__tooltip--end')
  })

  it('anchors the tooltip at the start for the first index', () => {
    const wrapper = mountChart({ selectedIndex: 0 })

    expect(wrapper.find('[data-test="ui-line-chart-tooltip"]').classes()).toContain('ui-line-chart__tooltip--start')
  })

  it('shows the empty text when no series has points', () => {
    const wrapper = mountChart({ series: [{ key: 'top', label: 'Top-Satz', points: [], style: 'solid' }], selectedIndex: 2 })

    expect(wrapper.find('[data-test="ui-line-chart-empty"]').text()).toBe('Noch keine Daten')
    expect(wrapper.find('svg').exists()).toBe(false)
  })
})
