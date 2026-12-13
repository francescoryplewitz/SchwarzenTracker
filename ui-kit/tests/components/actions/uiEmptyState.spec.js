import { describe, expect, it } from 'vitest'
import { UiEmptyState } from '../../../src/components/actions/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('UiEmptyState', () => {
  it('renders icon, title, description and the action slot', () => {
    const { wrapper } = mountWithQuasar(UiEmptyState, {
      props: { title: 'Noch keine Übungen', description: 'Füge deine erste Übung hinzu.', icon: icons.tracker.workout },
      slots: { action: '<button data-test="add-exercise">Übung hinzufügen</button>' }
    })

    expect(wrapper.find('.ui-empty-state__icon .q-icon').classes()).toContain(icons.tracker.workout)
    expect(wrapper.find('.ui-empty-state__title').text()).toBe('Noch keine Übungen')
    expect(wrapper.find('.ui-empty-state__description').text()).toBe('Füge deine erste Übung hinzu.')
    expect(wrapper.find('[data-test="add-exercise"]').exists()).toBe(true)
  })

  it('omits the description when none is given', () => {
    const { wrapper } = mountWithQuasar(UiEmptyState, {
      props: { title: 'Leer', icon: icons.tracker.workout }
    })

    expect(wrapper.find('.ui-empty-state__description').exists()).toBe(false)
  })
})
