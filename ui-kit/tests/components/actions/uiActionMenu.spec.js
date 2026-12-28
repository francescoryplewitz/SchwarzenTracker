import { describe, expect, it, vi } from 'vitest'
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
  it('shows the trigger with a rim by default and without a frame with variant plain', () => {
    expect(mountMenu().find('[data-test="ui-action-menu-trigger"]').classes()).toContain('ui-icon-button--outline')
    expect(mountMenu({ variant: 'plain' }).find('[data-test="ui-action-menu-trigger"]').classes()).toContain('ui-icon-button--plain')
  })

  it('renders an icon button trigger with the more icon and aria-label', () => {
    const wrapper = mountMenu()
    const trigger = wrapper.find('[data-test="ui-action-menu-trigger"]')

    expect(trigger.attributes('aria-label')).toBe('Weitere Aktionen')
    expect(trigger.find('.q-icon').classes()).toContain(icons.action.more)
  })

  it('uses the outline icon button as trigger', () => {
    expect(mountMenu().find('[data-test="ui-action-menu-trigger"]').classes()).toContain('ui-icon-button--outline')
  })

  it('opens a panel with all actions and tones', async () => {
    const wrapper = mountMenu()

    await openMenu(wrapper)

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

  it('closes when the selection removes the tapped action', async () => {
    const wrapper = mountMenu({ onSelect: () => wrapper.setProps({ actions: [actions[1]] }) })
    await openMenu(wrapper)

    document.body.querySelector('[data-test="ui-action-menu-item-copy"]').click()

    await vi.waitFor(() => expect(document.body.querySelector('.ui-action-menu__panel')).toBe(null))
    wrapper.unmount()
  })

  it('shows the current choice as text capsule and marks it with a check', async () => {
    const choices = [{ key: 'month', label: 'Letzter Monat' }, { key: 'custom', label: 'Eigener Zeitraum', icon: icons.form.date }]
    const wrapper = mountMenu({ label: 'Zeitraum', actions: choices, triggerLabel: '1 Monat', selected: 'month' })
    const trigger = wrapper.find('[data-test="ui-action-menu-trigger"]')

    expect(trigger.text()).toBe('1 Monat')
    expect(trigger.attributes('aria-label')).toBe('Zeitraum: 1 Monat')

    await openMenu(wrapper)
    const item = key => document.body.querySelector(`[data-test="ui-action-menu-item-${key}"]`)

    expect(item('month').getAttribute('aria-current')).toBe('true')
    expect(item('month').querySelector('.q-icon').classList).toContain(icons.form.check)
    expect(item('custom').getAttribute('aria-current')).toBe(null)
    expect(item('custom').querySelector('.q-icon').classList).toContain(icons.form.date)

    await wrapper.setProps({ selected: 'custom' })

    expect(item('month').querySelector('.q-icon')).toBe(null)
  })
})
