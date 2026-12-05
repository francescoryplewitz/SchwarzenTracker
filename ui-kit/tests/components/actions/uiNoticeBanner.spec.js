import { describe, expect, it } from 'vitest'
import { UiNoticeBanner } from '../../../src/components/actions/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('UiNoticeBanner', () => {
  it('renders an info banner as status with title and description', () => {
    const { wrapper } = mountWithQuasar(UiNoticeBanner, {
      props: { title: 'Offline', description: 'Wird später gespeichert.' }
    })

    expect(wrapper.attributes('role')).toBe('status')
    expect(wrapper.classes()).toContain('ui-notice-banner--info')
    expect(wrapper.find('.ui-notice-banner__icon').classes()).toContain(icons.status.infoOutline)
    expect(wrapper.text()).toContain('Offline')
    expect(wrapper.find('.ui-notice-banner__description').text()).toBe('Wird später gespeichert.')
  })

  it.each([
    ['warning', icons.status.warningOutline],
    ['negative', icons.status.error]
  ])('renders a %s banner as alert', (tone, icon) => {
    const { wrapper } = mountWithQuasar(UiNoticeBanner, { props: { title: 'Achtung', tone } })

    expect(wrapper.attributes('role')).toBe('alert')
    expect(wrapper.classes()).toContain(`ui-notice-banner--${tone}`)
    expect(wrapper.find('.ui-notice-banner__icon').classes()).toContain(icon)
    expect(wrapper.find('.ui-notice-banner__description').exists()).toBe(false)
  })

  it('renders default slot content', () => {
    const { wrapper } = mountWithQuasar(UiNoticeBanner, {
      props: { title: 'Hinweis' },
      slots: { default: '<span data-test="extra">Mehr</span>' }
    })

    expect(wrapper.find('[data-test="extra"]').text()).toBe('Mehr')
  })
})
