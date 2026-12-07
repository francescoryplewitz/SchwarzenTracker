import { describe, expect, it } from 'vitest'
import { UiStatusBadge } from '../../../src/components/actions/index.js'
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

  it.each(['positive', 'warning', 'negative', 'info'])('applies the %s tone class', (tone) => {
    const { wrapper } = mountWithQuasar(UiStatusBadge, { props: { label: 'Status', tone } })

    expect(wrapper.classes()).toContain(`ui-status-badge--${tone}`)
  })
})
