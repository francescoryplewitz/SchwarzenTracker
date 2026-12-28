import { describe, expect, it } from 'vitest'
import BarChart from '../../../src/components/display/barChart.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const bars = [
  { key: 'w45', label: 'KW 45', when: ['KW 45', '02.11. – 08.11.'], value: 2 },
  { key: 'w46', label: 'KW 46', when: ['KW 46', '09.11. – 15.11.'], value: 4 },
  { key: 'w47', label: 'KW 47', when: ['KW 47', '16.11. – 22.11.'], value: 1 }
]

const mountChart = props => mountWithQuasar(BarChart, {
  props: { bars, unitOf: value => (value === 1 ? 'Workout' : 'Workouts'), ariaLabel: 'Workouts pro Woche', ...props }
}).wrapper

const barOf = (wrapper, key) => wrapper.find(`[data-test="bar-chart-bar-${key}"]`)
const texts = (wrapper, name) => wrapper.findAll(`[data-test="${name}"]`).map(item => item.text())

describe('BarChart', () => {
  it('draws the bars from 0 on the scale of the y axis', () => {
    const wrapper = mountChart()

    expect(texts(wrapper, 'chart-tick')).toEqual(['0', '1', '2', '3', '4'])
    expect(['w45', 'w46', 'w47'].map(key => Number(barOf(wrapper, key).attributes('height')))).toEqual([81, 162, 40.5])
  })

  it('starts with the latest bar and its value', () => {
    const wrapper = mountChart()

    expect(barOf(wrapper, 'w47').classes()).toContain('bar-chart__bar--selected')
    expect(texts(wrapper, 'chart-value')).toEqual(['1Workout'])
    expect(wrapper.find('[data-test="chart-when"]').text()).toContain('16.11. – 22.11.')
  })

  it('shows the value of another selected bar', async () => {
    const wrapper = mountChart()

    await wrapper.find('[data-test="chart"]').trigger('keydown', { key: 'ArrowLeft' })

    expect(barOf(wrapper, 'w46').classes()).toContain('bar-chart__bar--selected')
    expect(barOf(wrapper, 'w47').classes()).not.toContain('bar-chart__bar--selected')
    expect(texts(wrapper, 'chart-value')).toEqual(['4Workouts'])
  })

  it('starts at the latest bar again when the bars change', async () => {
    const wrapper = mountChart()

    await wrapper.setProps({ bars: bars.slice(0, 1) })

    expect(barOf(wrapper, 'w45').classes()).toContain('bar-chart__bar--selected')
    expect(texts(wrapper, 'chart-value')).toEqual(['2Workouts'])
  })

  it('keeps many bars apart and an empty chart flat', () => {
    const weeks = Array.from({ length: 28 }, (_, index) => ({ key: `w${index}`, label: `KW ${index}`, when: [], value: 0 }))
    const rects = mountChart({ bars: weeks }).findAll('.bar-chart__bar')
    const xOf = rect => Number(rect.attributes('x'))

    expect(xOf(rects[1]) - xOf(rects[0])).toBeGreaterThan(Number(rects[0].attributes('width')))
    expect(rects.every(rect => Number(rect.attributes('height')) === 0)).toBe(true)
  })
})
