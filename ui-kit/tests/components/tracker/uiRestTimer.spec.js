import { describe, expect, it } from 'vitest'
import { UiRestTimer } from '../../../src/components/tracker/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const labels = {
  label: 'Pause',
  totalLabel: 'von',
  minusLabel: '−15 s',
  plusLabel: '+15 s',
  skipLabel: 'Überspringen',
  pauseLabel: 'Pausieren',
  resumeLabel: 'Fortsetzen',
  collapseLabel: 'Zuklappen'
}

const mountTimer = props => mountWithQuasar(UiRestTimer, {
  props: { remainingSeconds: 84, totalSeconds: 120, running: true, expanded: true, ...labels, ...props }
}).wrapper

const find = (wrapper, name) => wrapper.find(`[data-test="ui-rest-timer${name}"]`)

describe('UiRestTimer', () => {
  describe('Collapsed', () => {
    it('shows a glass capsule with label and the remaining time as mm:ss, no controls', () => {
      const wrapper = mountTimer({ expanded: false })

      expect(find(wrapper, '').element.tagName).toBe('BUTTON')
      expect(find(wrapper, '').classes()).toEqual(expect.arrayContaining(['ui-glass', 'ui-rest-timer--pill']))
      expect(wrapper.find('.ui-rest-timer__label').text()).toBe('Pause')
      expect(find(wrapper, '-value').text()).toBe('01:24')
      expect(find(wrapper, '-skip').exists()).toBe(false)
    })

    it('expands on tap', async () => {
      const wrapper = mountTimer({ expanded: false })

      await find(wrapper, '').trigger('click')

      expect(wrapper.emitted('update:expanded')).toEqual([[true]])
    })

    it('sets the ring progress of the capsule', () => {
      const wrapper = mountTimer({ expanded: false, remainingSeconds: 60 })
      const circumference = 2 * Math.PI * 11
      const progress = find(wrapper, '-progress')

      expect(Number(progress.attributes('stroke-dasharray'))).toBeCloseTo(circumference, 6)
      expect(Number(progress.attributes('stroke-dashoffset'))).toBeCloseTo(circumference / 2, 6)
    })
  })

  describe('Expanded', () => {
    it('shows the remaining time, the total and keeps two minute digits', () => {
      const wrapper = mountTimer({ remainingSeconds: 605, totalSeconds: 900 })

      expect(find(wrapper, '').classes()).toEqual(expect.arrayContaining(['ui-glass', 'ui-rest-timer--panel']))
      expect(find(wrapper, '-value').text()).toBe('10:05')
      expect(find(wrapper, '-total').text()).toBe('von 15:00')
    })

    it.each([
      [120, 0],
      [0, 1]
    ])('sets the ring progress for %i of 120 seconds', (remainingSeconds, share) => {
      const circumference = 2 * Math.PI * 25
      const progress = find(mountTimer({ remainingSeconds }), '-progress')

      expect(Number(progress.attributes('stroke-dashoffset'))).toBeCloseTo(circumference * share, 6)
    })

    it.each([
      [true, 'Pausieren', icons.action.pause, 'pause'],
      [false, 'Fortsetzen', icons.action.play, 'resume']
    ])('running %s: the ring is labelled %s and emits %s', async (running, label, icon, event) => {
      const wrapper = mountTimer({ running })
      const toggle = find(wrapper, '-toggle')

      expect(toggle.attributes('aria-label')).toBe(label)
      expect(toggle.find('.q-icon').classes()).toContain(icon)

      await toggle.trigger('click')

      expect(wrapper.emitted(event)).toHaveLength(1)
    })

    it('emits adjust with -15 and +15 seconds and skip from the primary button', async () => {
      const wrapper = mountTimer()

      await find(wrapper, '-minus').trigger('click')
      await find(wrapper, '-plus').trigger('click')
      await find(wrapper, '-skip').trigger('click')

      expect(wrapper.emitted('adjust')).toEqual([[-15], [15]])
      expect(wrapper.emitted('skip')).toHaveLength(1)
      expect(find(wrapper, '-skip').classes()).toContain('ui-action-button--primary')
    })

    it('collapses from the chevron', async () => {
      const wrapper = mountTimer()
      const collapse = find(wrapper, '-collapse')

      expect(collapse.attributes('aria-label')).toBe('Zuklappen')

      await collapse.trigger('click')

      expect(wrapper.emitted('update:expanded')).toEqual([[false]])
    })
  })
})
