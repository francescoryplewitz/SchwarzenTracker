import { describe, expect, it } from 'vitest'
import MuscleMap from '../../../src/components/display/muscleMap.vue'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const labels = {
  CHEST: 'Brust',
  BACK: 'Rücken',
  SHOULDERS: 'Schultern',
  BICEPS: 'Bizeps',
  TRICEPS: 'Trizeps',
  FOREARMS: 'Unterarme',
  ABS: 'Bauch',
  OBLIQUES: 'Seitliche Bauchmuskeln',
  QUADS: 'Quadrizeps',
  HAMSTRINGS: 'Beinbeuger',
  GLUTES: 'Gesäß',
  CALVES: 'Waden'
}

const mountMap = (props = {}) => mountWithQuasar(MuscleMap, {
  props: { labels, ariaLabel: 'Beanspruchte Muskeln', frontLabel: 'Vorne', backLabel: 'Hinten', ...props }
}).wrapper

const muscle = (wrapper, view, key) => wrapper.find(`[data-test="muscle-map-${view}-${key}"]`)
const muscleKeys = (wrapper, view) => wrapper.findAll(`[data-test="muscle-map-${view}"] .muscle-map__muscle`)
  .map(group => group.attributes('data-test').replace(`muscle-map-${view}-`, ''))
const intensity = (wrapper, view, key) => muscle(wrapper, view, key).attributes('style')

describe('MuscleMap', () => {
  describe('Rendering', () => {
    it('shows front and back view side by side with their captions', () => {
      const wrapper = mountMap()

      expect(wrapper.findAll('figcaption').map(caption => caption.text())).toEqual(['Vorne', 'Hinten'])
      expect(muscleKeys(wrapper, 'front')).toEqual(['SHOULDERS', 'CHEST', 'BICEPS', 'FOREARMS', 'ABS', 'OBLIQUES', 'QUADS', 'CALVES'])
      expect(muscleKeys(wrapper, 'back')).toEqual(['SHOULDERS', 'BACK', 'TRICEPS', 'FOREARMS', 'GLUTES', 'HAMSTRINGS', 'CALVES'])
    })

    it('is one image with the ARIA label when not interactive', () => {
      const wrapper = mountMap()
      const figures = wrapper.find('[data-test="muscle-map-figures"]')

      expect(figures.attributes('role')).toBe('img')
      expect(figures.attributes('aria-label')).toBe('Beanspruchte Muskeln')
      expect(wrapper.find('[data-test="muscle-map-front"]').attributes('aria-hidden')).toBe('true')
      expect(muscle(wrapper, 'front', 'CHEST').attributes('role')).toBeUndefined()
      expect(muscle(wrapper, 'front', 'CHEST').attributes('tabindex')).toBeUndefined()
    })

    it('dims every muscle without values', () => {
      const wrapper = mountMap()

      expect(wrapper.findAll('.muscle-map__muscle--active')).toHaveLength(0)
      expect(intensity(wrapper, 'front', 'CHEST')).toContain('--ui-muscle-intensity: 0')
      expect(wrapper.find('[data-test="muscle-map-legend"]').exists()).toBe(false)
    })
  })

  describe('Values', () => {
    it('scales the intensity to the largest value and dims zero and missing values', () => {
      const wrapper = mountMap({ values: { CHEST: 12, BACK: 9, TRICEPS: 3, ABS: 0 } })

      expect(intensity(wrapper, 'front', 'CHEST')).toContain('--ui-muscle-intensity: 1')
      expect(intensity(wrapper, 'back', 'BACK')).toContain('--ui-muscle-intensity: 0.75')
      expect(intensity(wrapper, 'back', 'TRICEPS')).toContain('--ui-muscle-intensity: 0.25')
      expect(muscle(wrapper, 'front', 'CHEST').classes()).toContain('muscle-map__muscle--active')
      expect(muscle(wrapper, 'front', 'ABS').classes()).not.toContain('muscle-map__muscle--active')
      expect(muscle(wrapper, 'front', 'BICEPS').classes()).not.toContain('muscle-map__muscle--active')
    })

    it('lights a muscle in both views where it shows twice', () => {
      const wrapper = mountMap({ values: { SHOULDERS: 4 } })

      expect(muscle(wrapper, 'front', 'SHOULDERS').classes()).toContain('muscle-map__muscle--active')
      expect(muscle(wrapper, 'back', 'SHOULDERS').classes()).toContain('muscle-map__muscle--active')
    })

    it('lists the active muscles in the legend by value, largest first', () => {
      const wrapper = mountMap({ values: { TRICEPS: 1, CHEST: 3, ABS: 0, SHOULDERS: 2 }, showLegend: true })

      expect(wrapper.findAll('[data-test="muscle-map-legend"] li').map(item => item.text())).toEqual(['Brust', 'Schultern', 'Trizeps'])
      expect(wrapper.find('[data-test="muscle-map-legend-CHEST"]').exists()).toBe(true)
    })

    it('hides the legend unless showLegend is set', () => {
      const wrapper = mountMap({ values: { CHEST: 3 } })

      expect(wrapper.find('[data-test="muscle-map-legend"]').exists()).toBe(false)
    })
  })

  describe('Bar legend', () => {
    const planValues = { CHEST: 10, BACK: 6, BICEPS: 3, ABS: 0 }
    const barProps = { values: planValues, showLegend: true, legend: 'bars', legendTitle: 'Sätze je Muskelgruppe', legendUnitLabel: 'Sätze', untrainedLabel: 'Nicht trainiert' }
    const barWidth = (wrapper, key) => wrapper.find(`[data-test="muscle-map-legend-${key}-bar-fill"]`).attributes('style')

    it('lists the active muscles with value and unit, largest first, under the title', () => {
      const wrapper = mountMap(barProps)

      expect(wrapper.find('[data-test="muscle-map-legend-title"]').text()).toBe('Sätze je Muskelgruppe')
      expect(wrapper.findAll('.muscle-map__bar-row').map(row => row.findAll(':scope > *').map(part => part.text()).join(' | '))).toEqual(['Brust |  | 10 Sätze', 'Rücken |  | 6 Sätze', 'Bizeps |  | 3 Sätze'])
      expect(wrapper.find('.muscle-map__legend-item').exists()).toBe(false)
    })

    it('sizes each bar relative to the largest value', () => {
      const wrapper = mountMap(barProps)

      expect(barWidth(wrapper, 'CHEST')).toContain('width: 100%')
      expect(barWidth(wrapper, 'BACK')).toContain('width: 60%')
      expect(barWidth(wrapper, 'BICEPS')).toContain('width: 30%')
      expect(wrapper.find('[data-test="muscle-map-legend-BACK-bar"]').attributes('aria-hidden')).toBe('true')
    })

    it('names the untrained muscles in label order', () => {
      const wrapper = mountMap(barProps)

      expect(wrapper.find('[data-test="muscle-map-untrained"]').text())
        .toBe('Nicht trainiert: Schultern, Trizeps, Unterarme, Bauch, Seitliche Bauchmuskeln, Quadrizeps, Beinbeuger, Gesäß, Waden')
    })

    it('renders neither title nor untrained line without their texts or when every muscle is trained', () => {
      const allTrained = Object.fromEntries(Object.keys(labels).map(key => [key, 2]))
      const wrapper = mountMap({ values: allTrained, showLegend: true, legend: 'bars', untrainedLabel: 'Nicht trainiert' })

      expect(wrapper.find('[data-test="muscle-map-legend-title"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="muscle-map-untrained"]').exists()).toBe(false)
      expect(mountMap({ ...barProps, untrainedLabel: undefined }).find('[data-test="muscle-map-untrained"]').exists()).toBe(false)
    })

    it('renders neither title nor bars without values', () => {
      const wrapper = mountMap({ ...barProps, values: { CHEST: 0 } })

      expect(wrapper.find('[data-test="muscle-map-legend"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="muscle-map-legend-title"]').exists()).toBe(false)
    })

    it('accepts only dots and bars', () => {
      const { validator } = MuscleMap.props.legend

      expect(['dots', 'bars'].map(validator)).toEqual([true, true])
      expect(validator('pie')).toBe(false)
    })
  })

  describe('Selection', () => {
    it('marks the selected muscle', () => {
      const wrapper = mountMap({ selected: 'BACK' })

      expect(muscle(wrapper, 'back', 'BACK').classes()).toContain('muscle-map__muscle--selected')
      expect(wrapper.findAll('.muscle-map__muscle--selected')).toHaveLength(1)
    })

    it('marks several selected muscles', () => {
      const wrapper = mountMap({ interactive: true, selected: ['BACK', 'CHEST'] })

      expect(wrapper.findAll('.muscle-map__muscle--selected')).toHaveLength(2)
      expect(muscle(wrapper, 'front', 'CHEST').attributes('aria-pressed')).toBe('true')
      expect(muscle(wrapper, 'front', 'ABS').attributes('aria-pressed')).toBe('false')
    })

    it('ignores taps when not interactive', async () => {
      const wrapper = mountMap()

      await muscle(wrapper, 'front', 'CHEST').trigger('click')

      expect(wrapper.emitted('select')).toBeUndefined()
    })

    it('makes the muscles buttons with label and pressed state when interactive', () => {
      const wrapper = mountMap({ interactive: true, selected: 'CHEST' })
      const chest = muscle(wrapper, 'front', 'CHEST')

      expect(wrapper.find('[data-test="muscle-map-figures"]').attributes('role')).toBe('group')
      // The focusable muscles stay visible to screen readers
      expect(wrapper.find('[data-test="muscle-map-front"]').attributes('aria-hidden')).toBeUndefined()
      expect(chest.attributes('role')).toBe('button')
      expect(chest.attributes('tabindex')).toBe('0')
      expect(chest.attributes('aria-label')).toBe('Brust')
      expect(chest.attributes('aria-pressed')).toBe('true')
      expect(muscle(wrapper, 'back', 'BACK').attributes('aria-pressed')).toBe('false')
    })

    it('keeps the back copy of a muscle out of the tab order', () => {
      const wrapper = mountMap({ interactive: true })

      expect(muscle(wrapper, 'back', 'SHOULDERS').attributes('tabindex')).toBe('-1')
      expect(muscle(wrapper, 'back', 'SHOULDERS').attributes('aria-hidden')).toBe('true')
      expect(muscle(wrapper, 'back', 'GLUTES').attributes('tabindex')).toBe('0')
      expect(muscle(wrapper, 'back', 'GLUTES').attributes('aria-hidden')).toBeUndefined()
    })

    it('emits the tapped muscle', async () => {
      const wrapper = mountMap({ interactive: true })

      await muscle(wrapper, 'back', 'BACK').trigger('click')
      await muscle(wrapper, 'back', 'SHOULDERS').trigger('click')

      expect(wrapper.emitted('select')).toEqual([['BACK'], ['SHOULDERS']])
    })

    it('selects with Enter and Space', async () => {
      const wrapper = mountMap({ interactive: true })

      await muscle(wrapper, 'front', 'QUADS').trigger('keydown', { key: 'Enter' })
      await muscle(wrapper, 'front', 'CALVES').trigger('keydown', { key: ' ' })

      expect(wrapper.emitted('select')).toEqual([['QUADS'], ['CALVES']])
    })
  })
})
