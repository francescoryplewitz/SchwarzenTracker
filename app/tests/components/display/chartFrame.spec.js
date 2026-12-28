import { describe, expect, it } from 'vitest'
import ChartFrame from '../../../src/components/display/chartFrame.vue'
import { impacts } from '../../mocks/capacitor/haptics.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const points = [100, 200, 300].map((x, index) => ({ x, label: `KW ${index}`, when: [`KW ${index}`, '02.11. – 08.11.'] }))

// The chart is drawn at twice the size of its viewBox (326) and starts 10 px from the left
const mountChart = (props) => {
  const { wrapper } = mountWithQuasar(ChartFrame, {
    props: {
      points,
      ticks: [{ y: 172, text: '0' }, { y: 10, text: '10' }],
      left: 26,
      selectedIndex: 2,
      values: [{ key: 'value', text: '3', unit: 'Workouts' }],
      ariaLabel: 'Workouts pro Woche',
      'onUpdate:selectedIndex': selectedIndex => wrapper.setProps({ selectedIndex }),
      ...props
    }
  })
  wrapper.find('[data-test="chart-touch"]').element.getBoundingClientRect = () => ({ left: 10, width: 652 })
  return wrapper
}

const touch = (wrapper, type, x, buttons = 1) => wrapper.find('[data-test="chart-touch"]').trigger(type, { clientX: 10 + 2 * x, buttons })
const selections = wrapper => (wrapper.emitted('update:selectedIndex') ?? []).flat()

describe('ChartFrame', () => {
  it('selects the nearest point on touch and jumps from point to point while the finger glides', async () => {
    const wrapper = mountChart()

    await touch(wrapper, 'pointerdown', 210)
    await touch(wrapper, 'pointermove', 170)
    await touch(wrapper, 'pointermove', 140)
    await touch(wrapper, 'pointermove', -50)
    await touch(wrapper, 'pointermove', 290)

    expect(selections(wrapper)).toEqual([1, 0, 2])
    expect(impacts()).toHaveLength(3)
  })

  it('ignores a mouse that moves without a pressed button', async () => {
    const wrapper = mountChart()

    await touch(wrapper, 'pointermove', 100, 0)

    expect(selections(wrapper)).toEqual([])
  })

  it('moves with the arrow keys and stops at the ends', async () => {
    const wrapper = mountChart()
    const chart = wrapper.find('[data-test="chart"]')

    await chart.trigger('keydown', { key: 'ArrowRight' })
    expect(selections(wrapper)).toEqual([])
    for (let count = 0; count < 3; count++) {
      await chart.trigger('keydown', { key: 'ArrowLeft' })
    }

    expect(selections(wrapper)).toEqual([1, 0])
    expect(impacts()).toHaveLength(0)
  })

  it('reads out the selected point as a slider', () => {
    const chart = mountChart().find('[data-test="chart"]')

    expect(chart.attributes('role')).toBe('slider')
    expect(chart.attributes('aria-label')).toBe('Workouts pro Woche')
    expect(chart.attributes('aria-valuenow')).toBe('3')
    expect(chart.attributes('aria-valuetext')).toBe('KW 2 02.11. – 08.11., 3 Workouts')
  })
})
