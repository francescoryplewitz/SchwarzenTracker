import { describe, expect, it } from 'vitest'
import { UiTimerBar } from '../../../src/components/tracker/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const labels = {
  pauseLabel: 'Pausieren',
  resumeLabel: 'Fortsetzen',
  durationLabel: 'Läuft seit',
  restLabel: 'Pause',
  totalLabel: 'von',
  minusLabel: '−15 s',
  plusLabel: '+15 s',
  skipLabel: 'Überspringen',
  restPauseLabel: 'Pause anhalten',
  restResumeLabel: 'Pause fortsetzen',
  collapseLabel: 'Zuklappen'
}

const rest = { restRemainingSeconds: 84, restTotalSeconds: 120, restRunning: true }

const mountBar = props => mountWithQuasar(UiTimerBar, {
  props: { duration: '0:05:30', expanded: false, ...labels, ...props }
}).wrapper

const find = (wrapper, name) => wrapper.find(`[data-test="ui-timer-bar${name}"]`)

describe('UiTimerBar', () => {
  describe('Overall duration', () => {
    it.each([
      ['without a rest', {}],
      ['with a collapsed rest', rest],
      ['with an expanded rest', { ...rest, expanded: true }]
    ])('%s: shows the duration as timer with a pause button that emits toggle', async (name, props) => {
      const wrapper = mountBar(props)
      const toggle = find(wrapper, '-toggle')

      expect(find(wrapper, '-duration').text()).toBe('0:05:30')
      expect(find(wrapper, '-duration').attributes('role')).toBe('timer')
      expect(toggle.attributes('aria-label')).toBe('Pausieren')
      expect(toggle.classes()).toContain('ui-icon-button--tint')
      expect(toggle.find('.q-icon').classes()).toContain(icons.action.pause)
      expect(wrapper.classes()).not.toContain('ui-timer-bar--paused')

      await toggle.trigger('click')

      expect(wrapper.emitted('toggle')).toHaveLength(1)
    })

    it.each([
      ['collapsed', false],
      ['expanded', true]
    ])('paused, %s: marks the duration with the warning tone and offers to resume', (name, expanded) => {
      const wrapper = mountBar({ ...rest, expanded, paused: true })
      const toggle = find(wrapper, '-toggle')

      expect(wrapper.classes()).toContain('ui-timer-bar--paused')
      expect(toggle.attributes('aria-label')).toBe('Fortsetzen')
      expect(toggle.find('.q-icon').classes()).toContain(icons.action.play)
    })
  })

  describe('Without a rest', () => {
    it.each([false, true])('expanded %s: shows only the compact glass capsule', (expanded) => {
      const wrapper = mountBar({ expanded })

      expect(wrapper.attributes('data-test')).toBe('ui-timer-bar')
      expect(wrapper.classes()).toContain('ui-glass')
      expect(wrapper.classes()).not.toContain('ui-timer-bar--rest')
      expect(wrapper.classes()).not.toContain('ui-timer-bar--panel')
      expect(find(wrapper, '-rest').exists()).toBe(false)
      expect(find(wrapper, '-value').exists()).toBe(false)
      expect(find(wrapper, '-skip').exists()).toBe(false)
    })
  })

  describe('Rest, collapsed', () => {
    it('widens the capsule with the label and the remaining time as mm:ss, no controls', () => {
      const wrapper = mountBar(rest)

      expect(wrapper.classes()).toEqual(expect.arrayContaining(['ui-glass', 'ui-timer-bar--rest']))
      expect(wrapper.classes()).not.toContain('ui-timer-bar--panel')
      expect(find(wrapper, '-rest').element.tagName).toBe('BUTTON')
      expect(find(wrapper, '-rest').text()).toContain('Pause')
      expect(find(wrapper, '-value').text()).toBe('01:24')
      expect(find(wrapper, '-skip').exists()).toBe(false)
      expect(find(wrapper, '-rest-toggle').exists()).toBe(false)
    })

    it('expands on a tap on the rest part', async () => {
      const wrapper = mountBar(rest)

      await find(wrapper, '-rest').trigger('click')

      expect(wrapper.emitted('update:expanded')).toEqual([[true]])
    })

    it('sets the ring progress of the capsule', () => {
      const wrapper = mountBar({ ...rest, restRemainingSeconds: 60 })
      const circumference = 2 * Math.PI * 11
      const progress = find(wrapper, '-progress')

      expect(Number(progress.attributes('stroke-dasharray'))).toBeCloseTo(circumference, 6)
      expect(Number(progress.attributes('stroke-dashoffset'))).toBeCloseTo(circumference / 2, 6)
    })
  })

  describe('Rest, expanded', () => {
    const mountPanel = props => mountBar({ ...rest, expanded: true, ...props })

    it('shows the panel with the remaining time, the total and the labelled duration', () => {
      const wrapper = mountPanel({ restRemainingSeconds: 605, restTotalSeconds: 900 })

      expect(wrapper.classes()).toEqual(expect.arrayContaining(['ui-glass', 'ui-timer-bar--panel']))
      expect(find(wrapper, '-value').text()).toBe('10:05')
      expect(find(wrapper, '-total').text()).toBe('von 15:00')
      expect(wrapper.find('.ui-timer-bar__foot').text()).toContain('Läuft seit')
      expect(find(wrapper, '-rest').exists()).toBe(false)
    })

    it('shows the next line only when it is given', async () => {
      const wrapper = mountPanel()

      expect(find(wrapper, '-next').exists()).toBe(false)

      await wrapper.setProps({ nextLabel: 'Pause · danach Satz 2 · Bankdrücken' })

      expect(find(wrapper, '-next').text()).toBe('Pause · danach Satz 2 · Bankdrücken')
    })

    it.each([
      [120, 0],
      [0, 1]
    ])('sets the ring progress for %i of 120 seconds', (restRemainingSeconds, share) => {
      const circumference = 2 * Math.PI * 25
      const progress = find(mountPanel({ restRemainingSeconds }), '-progress')

      expect(Number(progress.attributes('stroke-dashoffset'))).toBeCloseTo(circumference * share, 6)
    })

    it.each([
      [true, 'Pause anhalten', icons.action.pause, 'rest-pause'],
      [false, 'Pause fortsetzen', icons.action.play, 'rest-resume']
    ])('rest running %s: the ring is labelled %s and emits %s', async (restRunning, label, icon, event) => {
      const wrapper = mountPanel({ restRunning })
      const toggle = find(wrapper, '-rest-toggle')

      expect(toggle.attributes('aria-label')).toBe(label)
      expect(toggle.find('.q-icon').classes()).toContain(icon)

      await toggle.trigger('click')

      expect(wrapper.emitted(event)).toHaveLength(1)
      expect(wrapper.emitted('toggle')).toBeUndefined()
    })

    it('emits adjust with -15 and +15 seconds and skip from the primary button', async () => {
      const wrapper = mountPanel()

      await find(wrapper, '-minus').trigger('click')
      await find(wrapper, '-plus').trigger('click')
      await find(wrapper, '-skip').trigger('click')

      expect(wrapper.emitted('adjust')).toEqual([[-15], [15]])
      expect(wrapper.emitted('skip')).toHaveLength(1)
      expect(find(wrapper, '-skip').classes()).toContain('ui-action-button--primary')
    })

    it('collapses from the chevron', async () => {
      const wrapper = mountPanel()
      const collapse = find(wrapper, '-collapse')

      expect(collapse.attributes('aria-label')).toBe('Zuklappen')

      await collapse.trigger('click')

      expect(wrapper.emitted('update:expanded')).toEqual([[false]])
    })
  })

  describe('Actions', () => {
    const slots = {
      start: '<i data-test="start" />',
      action: '<i data-test="action" />'
    }
    const mountActions = (props, used = slots) => mountWithQuasar(UiTimerBar, {
      props: { duration: '0:05:30', expanded: false, ...labels, ...props },
      slots: used
    }).wrapper

    it('without the slots: is the plain capsule without places and hairlines', () => {
      const wrapper = mountBar(rest)

      expect(wrapper.classes()).not.toContain('ui-timer-bar--actions')
      expect(wrapper.find('.ui-timer-bar__side').exists()).toBe(false)
      expect(wrapper.find('.ui-timer-bar__rule').exists()).toBe(false)
    })

    it('shows start, the timer and the action as three groups with a hairline between them', () => {
      const wrapper = mountActions()

      expect(wrapper.classes()).toContain('ui-timer-bar--actions')
      expect(Array.from(wrapper.element.children, child => child.className)).toEqual([
        'ui-timer-bar__side', 'ui-timer-bar__rule', 'ui-timer-bar__timer', 'ui-timer-bar__rule', 'ui-timer-bar__side'
      ])
      expect(wrapper.find('.ui-timer-bar__side [data-test="start"]').exists()).toBe(true)
      expect(wrapper.find('.ui-timer-bar__side:last-child [data-test="action"]').exists()).toBe(true)
      expect(wrapper.find('.ui-timer-bar__timer [data-test="ui-timer-bar-duration"]').text()).toBe('0:05:30')
      expect(wrapper.find('.ui-timer-bar__timer [data-test="ui-timer-bar-toggle"]').exists()).toBe(true)
    })

    it('keeps the rest inside the timer group', () => {
      const wrapper = mountActions(rest)

      expect(wrapper.find('.ui-timer-bar__timer [data-test="ui-timer-bar-value"]').text()).toBe('01:24')
    })

    it('is a bar with one hairline when only start is used', () => {
      const wrapper = mountActions({}, { start: slots.start })

      expect(wrapper.classes()).toContain('ui-timer-bar--actions')
      expect(wrapper.findAll('.ui-timer-bar__rule')).toHaveLength(1)
      expect(wrapper.findAll('.ui-timer-bar__side')).toHaveLength(1)
    })

    it('leaves the slots out of the expanded panel', () => {
      const wrapper = mountActions({ ...rest, expanded: true })

      expect(wrapper.find('[data-test="action"]').exists()).toBe(false)
      expect(wrapper.find('[data-test="start"]').exists()).toBe(false)
    })
  })
})
