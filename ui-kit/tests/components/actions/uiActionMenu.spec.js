import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { UiActionMenu } from '../../../src/components/actions/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const actions = [
  { key: 'copy', label: 'Duplizieren', icon: icons.action.copy },
  { key: 'delete', label: 'Löschen', icon: icons.action.delete, tone: 'negative' }
]

const mountMenu = props => mountWithQuasar(UiActionMenu, {
  attachTo: document.body,
  props: { label: 'Weitere Aktionen', actions, ...props }
}).wrapper

const openMenu = async (wrapper) => {
  await wrapper.find('[data-test="ui-action-menu-trigger"]').trigger('click')
  await flushPromises()
}

describe('UiActionMenu', () => {
  it('renders an icon button trigger with the more icon and aria-label', () => {
    const wrapper = mountMenu()
    const trigger = wrapper.find('[data-test="ui-action-menu-trigger"]')

    expect(trigger.attributes('aria-label')).toBe('Weitere Aktionen')
    expect(trigger.find('.q-icon').classes()).toContain(icons.action.more)
  })

  it('passes the glass variant to the trigger', () => {
    const wrapper = mountMenu({ variant: 'glass' })

    expect(wrapper.find('[data-test="ui-action-menu-trigger"]').classes()).toContain('ui-glass--liquid')
  })

  it('opens a liquid glass panel with all actions and tones', async () => {
    const wrapper = mountMenu()

    await openMenu(wrapper)

    expect(document.body.querySelector('.ui-action-menu__panel').classList).toContain('ui-glass--liquid')
    const copy = document.body.querySelector('[data-test="ui-action-menu-item-copy"]')
    const remove = document.body.querySelector('[data-test="ui-action-menu-item-delete"]')
    expect(copy.textContent).toContain('Duplizieren')
    expect(copy.classList).toContain('ui-action-menu__item--default')
    expect(remove.classList).toContain('ui-action-menu__item--negative')
    wrapper.unmount()
  })

  it('emits the key of the selected action', async () => {
    const wrapper = mountMenu({ testId: 'plan-menu' })

    await wrapper.find('[data-test="plan-menu-trigger"]').trigger('click')
    await flushPromises()
    document.body.querySelector('[data-test="plan-menu-item-delete"]').click()

    expect(wrapper.emitted('select')).toEqual([['delete']])
    wrapper.unmount()
  })
})
