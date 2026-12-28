import { describe, expect, it } from 'vitest'
import { UiSideMenu } from '../../../src/components/navigation/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const items = [
  { value: 'history', label: 'Verlauf', icon: icons.navigation.history },
  { value: 'unsent', label: 'Nicht übertragen', icon: icons.action.retry, count: 3 }
]
const actions = [
  { value: 'logout', label: 'Abmelden', icon: icons.navigation.logout },
  { value: 'delete', label: 'Konto löschen', disable: true }
]

const mountMenu = (props, slots) => mountWithQuasar(UiSideMenu, { props: { title: 'Menü', ...props }, slots }).wrapper

describe('UiSideMenu', () => {
  it('shows the items in a named navigation with icon and count', () => {
    const wrapper = mountMenu({ items })

    expect(wrapper.find('nav[aria-label="Menü"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-side-menu-history-label"]').text()).toBe('Verlauf')
    expect(wrapper.find(`[data-test="ui-side-menu-history"] .${icons.navigation.history}`).exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-side-menu-unsent-count"]').text()).toBe('3')
    expect(wrapper.find('[data-test="ui-side-menu-history-count"]').exists()).toBe(false)
  })

  it('shows no navigation without items', () => {
    expect(mountMenu().find('nav').exists()).toBe(false)
  })

  it('mutes an action without icon and locks a disabled one', () => {
    const wrapper = mountMenu({ actions })

    expect(wrapper.find('[data-test="ui-side-menu-logout"]').classes()).not.toContain('ui-side-menu-row--muted')
    expect(wrapper.find('[data-test="ui-side-menu-delete"]').classes()).toContain('ui-side-menu-row--muted')
    expect(wrapper.find('[data-test="ui-side-menu-delete"]').attributes('disabled')).toBeDefined()
  })

  it('renders the header above and the footer slot before the actions', () => {
    const wrapper = mountMenu({ actions }, { header: '<p>Hallo Alex</p>', footer: '<p>Version 1.0</p>' })

    expect(wrapper.text()).toMatch(/^Hallo Alex.*Version 1\.0.*Abmelden/)
  })

  it('puts the setting slot into the group of the actions', () => {
    const wrapper = mountMenu({ actions }, { setting: '<p>Sprache</p>' })

    expect(wrapper.find('[data-test="ui-side-menu-footer"] .ui-group').text()).toMatch(/^Sprache.*Abmelden/)
  })

  it('hides the backdrop from screen readers and leaves it out without slot', () => {
    const wrapper = mountMenu({ actions }, { backdrop: '<img src="people.webp" alt="">' })

    expect(wrapper.find('[data-test="ui-side-menu-backdrop"][aria-hidden="true"] img').exists()).toBe(true)
    expect(mountMenu({ actions }).find('[data-test="ui-side-menu-backdrop"]').exists()).toBe(false)
  })

  it('emits the value of the chosen item or action', async () => {
    const wrapper = mountMenu({ items, actions })

    await wrapper.find('[data-test="ui-side-menu-history"]').trigger('click')
    await wrapper.find('[data-test="ui-side-menu-logout"]').trigger('click')

    expect(wrapper.emitted('select')).toEqual([['history'], ['logout']])
  })
})
