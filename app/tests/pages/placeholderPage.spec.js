import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { icons } from '@schwarzentracker/ui-kit'
import PlaceholderPage from '../../src/pages/placeholderPage.vue'
import { mountWithQuasar } from '../setup/mountWithQuasar.js'
import { setLocale } from '../../src/i18n/index.js'

describe('PlaceholderPage', () => {
  it('shows the statistics title with a coming soon state and its icon', () => {
    const { wrapper } = mountWithQuasar(PlaceholderPage, { props: { section: 'statistics' } })

    expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Statistik')
    expect(wrapper.find('[data-test="ui-empty-state"]').text()).toContain('Kommt bald')
    expect(wrapper.find(`[data-test="ui-empty-state"] .${icons.navigation.statistics}`).exists()).toBe(true)
  })

  it('switches the texts when the language changes', async () => {
    const { wrapper, locale } = mountWithQuasar(PlaceholderPage, { props: { section: 'statistics' } })

    setLocale('en')
    await nextTick()

    expect(wrapper.find('[data-test="ui-app-page-header-title"]').text()).toBe('Statistics')
    expect(wrapper.find('[data-test="ui-empty-state"]').text()).toContain('You will see your progress here soon.')
    expect(locale.value).toBe('en-US')
    expect(document.documentElement.lang).toBe('en')
  })
})
