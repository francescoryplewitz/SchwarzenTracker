import { describe, expect, it } from 'vitest'
import { UiIcon } from '../../../src/components/actions/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

describe('UiIcon', () => {
  it('renders a decorative icon hidden from screen readers and passes attributes on', () => {
    const { wrapper } = mountWithQuasar(UiIcon, {
      props: { name: icons.action.pause },
      attrs: { 'data-test': 'paused-icon', class: 'paused-line__icon' }
    })

    expect(wrapper.attributes('data-test')).toBe('paused-icon')
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['q-icon', 'paused-line__icon', icons.action.pause]))
    expect(wrapper.attributes('aria-hidden')).toBe('true')
    expect(wrapper.attributes('role')).toBe('presentation')
    expect(wrapper.attributes('aria-label')).toBeUndefined()
  })

  it('names the icon as an image when it has a label', () => {
    const { wrapper } = mountWithQuasar(UiIcon, { props: { name: icons.tracker.record, label: 'Neuer Rekord' } })

    expect(wrapper.attributes('role')).toBe('img')
    expect(wrapper.attributes('aria-label')).toBe('Neuer Rekord')
    expect(wrapper.attributes('aria-hidden')).toBeUndefined()
  })
})
