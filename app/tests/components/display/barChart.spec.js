import { describe, expect, it } from 'vitest'
import BarChart from '../../../src/components/display/barChart.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const bars = [
  { key: 'w45', label: '45', value: 2 },
  { key: 'w46', label: '46', value: 5 },
  { key: 'w47', label: 'Diese', value: 4 }
]

const mountChart = props => mountWithQuasar(BarChart, {
  props: { bars, emptyText: 'Noch keine Workouts', ariaLabel: '3 Workouts diese Woche', ...props }
}).wrapper

const barHeight = (wrapper, key) => Number(wrapper.find(`[data-test="bar-chart-bar-${key}"]`).attributes('height'))

describe('BarChart', () => {
  it('draws bars with heights proportional to their values', () => {
    const wrapper = mountChart()

    expect(barHeight(wrapper, 'w46')).toBeCloseTo(104, 6)
    expect(barHeight(wrapper, 'w45') / barHeight(wrapper, 'w46')).toBeCloseTo(0.4, 6)
    expect(barHeight(wrapper, 'w47') / barHeight(wrapper, 'w46')).toBeCloseTo(0.8, 6)
  })

  it('exposes the chart as image with the summary as accessible name', () => {
    const svg = mountChart().find('[data-test="bar-chart-svg"]')

    expect(svg.attributes('role')).toBe('img')
    expect(svg.attributes('aria-label')).toBe('3 Workouts diese Woche')
  })

  it('highlights the current bar and shows its value above it', () => {
    const wrapper = mountChart({ highlightKey: 'w47' })

    expect(wrapper.find('[data-test="bar-chart-bar-w47"]').classes()).toContain('bar-chart__bar--highlight')
    expect(wrapper.find('[data-test="bar-chart-bar-w45"]').classes()).not.toContain('bar-chart__bar--highlight')
    expect(wrapper.findAll('[data-test="bar-chart-value"]').map(value => value.text())).toEqual(['4'])
    expect(wrapper.text()).toContain('Diese')
  })

  it('draws a dashed goal line at the goal height with its label and marks bars that reached it', () => {
    const wrapper = mountChart({ goal: 4, goalLabel: 'Ziel 4', highlightKey: 'w47' })
    const goalY = Number(wrapper.find('[data-test="bar-chart-goal-line"]').attributes('y1'))

    expect(goalY).toBeCloseTo(124 - barHeight(wrapper, 'w47'), 6)
    expect(wrapper.find('[data-test="bar-chart-goal-label"]').text()).toBe('Ziel 4')
    expect(wrapper.find('[data-test="bar-chart-bar-w46"]').classes()).toContain('bar-chart__bar--reached')
    expect(wrapper.find('[data-test="bar-chart-bar-w45"]').classes()).not.toContain('bar-chart__bar--reached')
    expect(wrapper.find('[data-test="bar-chart-bar-w47"]').classes()).not.toContain('bar-chart__bar--reached')
  })

  it('scales to the goal when it is above all bars and hides the goal without one', () => {
    const withGoal = mountChart({ goal: 10, goalLabel: 'Ziel 10' })

    expect(barHeight(withGoal, 'w46')).toBeCloseTo(52, 6)
    expect(mountChart().find('[data-test="bar-chart-goal"]').exists()).toBe(false)
  })

  it('keeps the full bar width and every label with few bars', () => {
    const wrapper = mountChart()

    expect(wrapper.findAll('rect').map(rect => Number(rect.attributes('width')))).toEqual([14, 14, 14])
    expect(wrapper.findAll('.bar-chart__axis').map(label => label.text())).toEqual(['45', '46', 'Diese'])
  })

  it('narrows the bars and shows every 4th label counted from the highlighted one with 24 bars', () => {
    const weeks = Array.from({ length: 24 }, (_, index) => ({ key: `w${index}`, label: `KW ${index}`, value: index + 1 }))
    const wrapper = mountChart({ bars: weeks, highlightKey: 'w22' })
    const rects = wrapper.findAll('rect')
    const slot = 312 / 24

    expect(rects).toHaveLength(24)
    rects.forEach(rect => expect(Number(rect.attributes('width'))).toBeLessThan(slot))
    expect(Number(rects[1].attributes('x')) - Number(rects[0].attributes('x'))).toBeCloseTo(slot, 6)
    expect(wrapper.findAll('.bar-chart__axis').map(label => label.text()))
      .toEqual(['KW 2', 'KW 6', 'KW 10', 'KW 14', 'KW 18', 'KW 22'])
  })

  it('labels all of 6 bars and every 2nd of 8 and 12 bars, counted from the highlighted or else the first bar', () => {
    const weeksOf = count => Array.from({ length: count }, (_, index) => ({ key: `w${index}`, label: `KW ${index}`, value: 1 }))
    const labels = wrapper => wrapper.findAll('.bar-chart__axis').map(label => label.text())

    expect(labels(mountChart({ bars: weeksOf(6), highlightKey: 'w5' }))).toHaveLength(6)
    expect(labels(mountChart({ bars: weeksOf(8), highlightKey: 'w7' }))).toEqual(['KW 1', 'KW 3', 'KW 5', 'KW 7'])
    expect(labels(mountChart({ bars: weeksOf(12), highlightKey: 'w11' }))).toEqual(['KW 1', 'KW 3', 'KW 5', 'KW 7', 'KW 9', 'KW 11'])
    expect(labels(mountChart({ bars: weeksOf(12) }))).toEqual(['KW 0', 'KW 2', 'KW 4', 'KW 6', 'KW 8', 'KW 10'])
  })

  it('keeps zero bars flat', () => {
    const wrapper = mountChart({ bars: [{ key: 'w1', label: '1', value: 0 }] })

    expect(barHeight(wrapper, 'w1')).toBe(0)
  })

  it('shows the empty text without bars', () => {
    const wrapper = mountChart({ bars: [] })

    expect(wrapper.find('[data-test="bar-chart-empty"]').text()).toBe('Noch keine Workouts')
    expect(wrapper.find('svg').exists()).toBe(false)
  })
})
