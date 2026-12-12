import { describe, expect, it } from 'vitest'
import { UiWorkoutStatusCard } from '../../../src/components/tracker/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const running = {
  title: 'Oberkörper A/B',
  statusLabel: 'Läuft',
  startedText: 'gestartet 9:12 Uhr',
  duration: '0:42:15',
  done: 7,
  total: 14,
  setsLabel: 'Sätze',
  nextText: 'Als Nächstes: Latziehen · Satz 2 von 3',
  pausedText: 'Uhr angehalten seit 9:55 Uhr',
  actionLabel: 'Fortsetzen'
}

const mountCard = (props, slots) => mountWithQuasar(UiWorkoutStatusCard, { props: { ...running, ...props }, slots }).wrapper

describe('UiWorkoutStatusCard', () => {
  it('shows a running workout with status, start, title, badges, duration, progress and next set', () => {
    const wrapper = mountCard({}, { badges: '<span data-test="day">Tag B</span>' })

    expect(wrapper.classes()).not.toContain('ui-workout-status-card--paused')
    const status = wrapper.find('[data-test="ui-workout-status-card-status"]')
    expect(status.text()).toBe('Läuft')
    expect(status.classes()).toContain('ui-status-badge--positive')
    expect(wrapper.find('[data-test="ui-workout-status-card-started"]').text()).toBe('gestartet 9:12 Uhr')
    expect(wrapper.find('[data-test="ui-workout-status-card-title"]').text()).toBe('Oberkörper A/B')
    expect(wrapper.find('.ui-workout-status-card__title [data-test="day"]').text()).toBe('Tag B')
    expect(wrapper.find('[data-test="ui-workout-status-card-duration"]').text()).toBe('0:42:15')
    expect(wrapper.find('[data-test="ui-workout-status-card-sets"]').text()).toBe('7/14 Sätze')
    const bar = wrapper.find('[data-test="ui-workout-status-card-bar"]')
    expect(bar.attributes()).toMatchObject({ role: 'progressbar', 'aria-label': 'Sätze', 'aria-valuenow': '7', 'aria-valuemax': '14' })
    expect(bar.find('span').attributes('style')).toBe('width: 50%;')
    expect(wrapper.find('[data-test="ui-workout-status-card-next"]').text()).toBe('Als Nächstes: Latziehen · Satz 2 von 3')
    expect(wrapper.find('[data-test="ui-workout-status-card-paused"]').exists()).toBe(false)
    const action = wrapper.find('[data-test="ui-workout-status-card-action"]')
    expect(action.text()).toContain('Fortsetzen')
    expect(action.find('.q-icon').classes()).toContain(icons.action.play)
  })

  it('shows a paused workout with warning status and the paused line instead of the next set', () => {
    const wrapper = mountCard({ paused: true, statusLabel: 'Pausiert', testId: 'active-workout' })

    expect(wrapper.classes()).toContain('ui-workout-status-card--paused')
    expect(wrapper.find('[data-test="active-workout-status"]').classes()).toContain('ui-status-badge--warning')
    const line = wrapper.find('[data-test="active-workout-paused"]')
    expect(line.text()).toBe('Uhr angehalten seit 9:55 Uhr')
    expect(line.find('.q-icon').classes()).toContain(icons.action.pause)
    expect(wrapper.find('[data-test="active-workout-next"]').exists()).toBe(false)
  })

  it('renders neither start nor extra lines without their texts and an empty bar without sets', () => {
    const wrapper = mountCard({ startedText: undefined, nextText: undefined, done: 0, total: 0 })

    expect(wrapper.find('[data-test="ui-workout-status-card-started"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-workout-status-card-next"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-workout-status-card-paused"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-workout-status-card-bar"] span').attributes('style')).toBe('width: 0%;')
  })

  it('emits action on the main button', async () => {
    const wrapper = mountCard()

    await wrapper.find('[data-test="ui-workout-status-card-action"]').trigger('click')

    expect(wrapper.emitted('action')).toHaveLength(1)
  })
})
