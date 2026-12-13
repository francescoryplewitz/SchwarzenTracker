import { describe, expect, it } from 'vitest'
import { UiStatusBadge } from '../../../src/components/actions/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('UiStatusBadge', () => {
  it('renders the label with the neutral tone by default', () => {
    const { wrapper } = mountWithQuasar(UiStatusBadge, { props: { label: 'Entwurf' } })

    expect(wrapper.text()).toBe('Entwurf')
    expect(wrapper.classes()).toContain('ui-status-badge--neutral')
    expect(wrapper.classes()).toContain('ui-status-badge--dot')
  })

  it('renders without the dot when dot is false', () => {
    const { wrapper } = mountWithQuasar(UiStatusBadge, { props: { label: 'Eigene', tone: 'info', dot: false } })

    expect(wrapper.classes()).not.toContain('ui-status-badge--dot')
  })

  it.each(['positive', 'warning', 'negative', 'info', 'accent'])('applies the %s tone class', (tone) => {
    const { wrapper } = mountWithQuasar(UiStatusBadge, { props: { label: 'Status', tone } })

    expect(wrapper.classes()).toContain(`ui-status-badge--${tone}`)
  })
  it('shows an icon instead of the dot', () => {
    const { wrapper } = mountWithQuasar(UiStatusBadge, { props: { label: '+2,5 kg', tone: 'accent', icon: icons.tracker.record } })

    expect(wrapper.text()).toBe('+2,5 kg')
    expect(wrapper.classes()).not.toContain('ui-status-badge--dot')
    expect(wrapper.find('[data-test="ui-status-badge-icon"]').classes()).toContain(icons.tracker.record)
  })

  it('renders no icon by default', () => {
    const { wrapper } = mountWithQuasar(UiStatusBadge, { props: { label: 'Läuft', tone: 'positive' } })

    expect(wrapper.find('[data-test="ui-status-badge-icon"]').exists()).toBe(false)
  })
})
