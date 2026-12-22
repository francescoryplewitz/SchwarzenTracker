import { describe, expect, it } from 'vitest'
import { UiStepDots } from '../../../src/components/actions/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountDots = props => mountWithQuasar(UiStepDots, {
  props: { items: ['done', 'current', 'open', 'open'], label: 'Satz 2 von 4', ...props }
}).wrapper

const dotClasses = (wrapper, testId = 'ui-step-dots') => wrapper
  .findAll(`[data-test^="${testId}-dot-"]`)
  .map(dot => dot.classes().find(name => name.startsWith('ui-step-dots__dot--')))

describe('UiStepDots', () => {
  it('shows one dot per step in its state as a named image', () => {
    const wrapper = mountDots()

    expect(wrapper.attributes()).toMatchObject({ role: 'img', 'aria-label': 'Satz 2 von 4', 'data-test': 'ui-step-dots' })
    expect(dotClasses(wrapper)).toEqual([
      'ui-step-dots__dot--done',
      'ui-step-dots__dot--current',
      'ui-step-dots__dot--open',
      'ui-step-dots__dot--open'
    ])
    expect(wrapper.find('[data-test="ui-step-dots-icon"]').exists()).toBe(false)
  })

  it('shows a partly done step as half', () => {
    const wrapper = mountDots({ items: ['done', 'half', 'open'] })

    expect(dotClasses(wrapper)).toEqual([
      'ui-step-dots__dot--done',
      'ui-step-dots__dot--half',
      'ui-step-dots__dot--open'
    ])
  })

  it('shows a leading icon as an open step by default', () => {
    const wrapper = mountDots({ icon: icons.tracker.rest })

    const icon = wrapper.find('[data-test="ui-step-dots-icon"]')
    expect(icon.classes()).toEqual(expect.arrayContaining([icons.tracker.rest, 'ui-step-dots__icon--open']))
    expect(icon.attributes('aria-hidden')).toBe('true')
    expect(wrapper.element.firstElementChild).toBe(icon.element)
  })

  it('tints the icon by its state and takes a test id prefix', () => {
    const wrapper = mountDots({ items: ['open', 'open'], icon: icons.tracker.rest, iconState: 'current', testId: 'set-steps' })

    expect(wrapper.find('[data-test="set-steps-icon"]').classes()).toContain('ui-step-dots__icon--current')
    expect(dotClasses(wrapper, 'set-steps')).toEqual(['ui-step-dots__dot--open', 'ui-step-dots__dot--open'])
  })

  it('shows only the icon without steps', () => {
    const wrapper = mountDots({ items: [], icon: icons.tracker.rest, iconState: 'done' })

    expect(dotClasses(wrapper)).toEqual([])
    expect(wrapper.find('[data-test="ui-step-dots-icon"]').classes()).toContain('ui-step-dots__icon--done')
  })
})
