import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { icons } from '@schwarzentracker/ui-kit'
import PlaceholderPage from '../../src/pages/placeholderPage.vue'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'
import { setLocale } from '../../src/i18n/index.js'

const sections = [
  { section: 'training', title: 'Training', icon: icons.navigation.training },
  { section: 'plans', title: 'Pläne', icon: icons.navigation.plans },
  { section: 'statistics', title: 'Statistik', icon: icons.navigation.statistics }
]

describe('PlaceholderPage', () => {
  it.each(sections)('shows the $section title with a coming soon state', ({ section, title, icon }) => {
    const { wrapper } = mountWithQuasar(PlaceholderPage, { props: { section } })

    expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe(title)
    expect(wrapper.find('[data-test="ui-empty-state"]').text()).toContain('Kommt bald')
    expect(wrapper.find(`[data-test="ui-empty-state"] .${icon}`).exists()).toBe(true)
  })

  it('switches the texts when the language changes', async () => {
    const { wrapper, locale } = mountWithQuasar(PlaceholderPage, { props: { section: 'plans' } })

    setLocale('en')
    await nextTick()

    expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Plans')
    expect(wrapper.find('[data-test="ui-empty-state"]').text()).toContain('You will manage your training plans here soon.')
    expect(locale.value).toBe('en-US')
    expect(document.documentElement.lang).toBe('en')
  })
})
