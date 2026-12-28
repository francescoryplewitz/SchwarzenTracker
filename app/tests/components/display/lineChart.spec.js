import { describe, expect, it } from 'vitest'
import LineChart from '../../../src/components/display/lineChart.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const dates = ['10.09.', '17.09.', '24.09.']
const points = dates.map(label => ({ label, when: [`${label}2026`] }))
const series = [
  { key: 'topSet', label: 'Top-Satz', values: [72.5, 75, 77.5], units: ['kg × 9', 'kg × 8', 'kg × 6'] },
  { key: 'e1rm', label: 'e1RM', muted: true, values: [94.3, 95, 93], units: ['kg', 'kg', 'kg'] }
]

const mountChart = props => mountWithQuasar(LineChart, { props: { points, series, ariaLabel: 'Verlauf von Bankdrücken', ...props } }).wrapper
const texts = (wrapper, name) => wrapper.findAll(`[data-test="${name}"]`).map(item => item.text())

describe('LineChart', () => {
  it('draws one line per series on a common y axis', () => {
    const wrapper = mountChart()
    const lines = wrapper.findAll('[data-test="line-chart-line"]')

    expect(texts(wrapper, 'chart-tick')).toEqual(['70', '80', '90', '100'])
    expect(lines).toHaveLength(2)
    lines.forEach(line => expect(line.attributes('d')).toMatch(/^M\S+( L\S+){2}$/))
    expect(wrapper.findAll('.line-chart__series')[1].classes()).toContain('line-chart__series--muted')
  })

  it('shows legend, values and date of the latest point and marks it on both lines', () => {
    const wrapper = mountChart()

    expect(texts(wrapper, 'chart-legend')).toEqual(['Top-Satz', 'e1RM'])
    expect(texts(wrapper, 'chart-value')).toEqual(['77,5kg × 6', '93kg'])
    expect(texts(wrapper, 'chart-when')).toEqual(['24.09.2026'])
    expect(wrapper.findAll('[data-test="line-chart-selected-dot"]')).toHaveLength(2)
  })

  it('moves the values with the selection', async () => {
    const wrapper = mountChart()

    await wrapper.find('[data-test="chart"]').trigger('keydown', { key: 'ArrowLeft' })

    expect(texts(wrapper, 'chart-value')).toEqual(['75kg × 8', '95kg'])
    expect(texts(wrapper, 'chart-when')).toEqual(['17.09.2026'])
  })

  it('starts at the latest point again when the points change', async () => {
    const wrapper = mountChart()

    await wrapper.setProps({ points: points.slice(0, 2), series: series.map(item => ({ ...item, values: item.values.slice(0, 2), units: item.units.slice(0, 2) })) })

    expect(texts(wrapper, 'chart-when')).toEqual(['17.09.2026'])
  })

  it('puts a single point into the middle of the plot', () => {
    const wrapper = mountChart({ points: points.slice(0, 1), series: [{ ...series[0], values: [72.5], units: ['kg × 9'] }] })
    const x = Number(wrapper.find('[data-test="line-chart-selected-dot"]').attributes('cx'))

    expect(x).toBeGreaterThan(150)
    expect(x).toBeLessThan(200)
  })

  it('leaves the small dots out with many points', () => {
    const many = Array.from({ length: 31 }, (_, index) => index)
    const wrapper = mountChart({
      points: many.map(index => ({ label: `${index}`, when: [`${index}`] })),
      series: [{ ...series[0], values: many, units: many.map(() => 'kg') }]
    })

    expect(mountChart().findAll('.line-chart__dot')).toHaveLength(5)
    expect(wrapper.findAll('.line-chart__dot')).toHaveLength(1)
  })
})
