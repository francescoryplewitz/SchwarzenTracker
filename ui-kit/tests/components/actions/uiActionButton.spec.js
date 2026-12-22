import { describe, expect, it } from 'vitest'
import { UiActionButton } from '../../../src/components/actions/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountButton = props => mountWithQuasar(UiActionButton, {
  props: { label: 'Training starten', ...props }
}).wrapper

describe('UiActionButton', () => {
  it('drops the surface with plain', () => {
    expect(mountButton().find('[data-test="ui-action-button"]').classes()).not.toContain('ui-action-button--plain')
    expect(mountButton({ plain: true }).find('[data-test="ui-action-button"]').classes()).toContain('ui-action-button--plain')
  })

  it('renders the label and icon and emits click', async () => {
    const wrapper = mountButton({ icon: icons.action.play })
    const button = wrapper.find('[data-test="ui-action-button"]')

    expect(button.text()).toContain('Training starten')
    expect(button.find('.q-icon').text()).toBe('')
    expect(button.find('.q-icon').classes()).toContain(icons.action.play)

    await button.trigger('click')

    expect(wrapper.emitted('click')).toHaveLength(1)
  })

  it('places the icon after the label with iconRight', () => {
    const wrapper = mountButton({ iconRight: icons.action.skip })
    const content = wrapper.find('.q-btn__content')

    expect(content.findAll('.q-icon')).toHaveLength(1)
    expect(content.element.lastElementChild.classList).toContain(icons.action.skip)
    expect(content.element.firstElementChild.textContent).toBe('Training starten')
  })

  it('uses the primary tone by default, which maps to the mode-aware primary tokens', () => {
    const wrapper = mountButton()

    expect(wrapper.classes()).toContain('ui-action-button--primary')
    expect(wrapper.classes()).not.toContain('ui-action-button--block')
  })

  it.each(['secondary', 'warning', 'negative'])('applies the %s tone class', (tone) => {
    const wrapper = mountButton({ tone })

    expect(wrapper.classes()).toContain(`ui-action-button--${tone}`)
  })

  it('stretches to full width when block is set', () => {
    const wrapper = mountButton({ block: true })

    expect(wrapper.classes()).toContain('ui-action-button--block')
  })

  it('renders as a compact pill for the header row when pill is set', () => {
    const wrapper = mountButton({ label: 'Fertig', pill: true })

    expect(wrapper.classes()).toEqual(expect.arrayContaining(['ui-action-button--pill', 'ui-action-button--primary']))
    expect(mountButton().classes()).not.toContain('ui-action-button--pill')
  })

  it('shows a spinner with the label and emits nothing while loading', async () => {
    const wrapper = mountButton({ label: 'Speichert …', loading: true })

    expect(wrapper.find('.ui-action-button__spinner').exists()).toBe(true)
    expect(wrapper.text()).toContain('Speichert …')

    await wrapper.trigger('click')

    expect(wrapper.emitted('click')).toBeUndefined()
  })

  it('emits nothing when disabled', async () => {
    const wrapper = mountButton({ disable: true })

    expect(wrapper.classes()).toContain('disabled')

    await wrapper.trigger('click')

    expect(wrapper.emitted('click')).toBeUndefined()
  })

  it('lets the caller override the data-test hook', () => {
    const wrapper = mountWithQuasar(UiActionButton, {
      props: { label: 'Speichern' },
      attrs: { 'data-test': 'save-button' }
    }).wrapper

    expect(wrapper.attributes('data-test')).toBe('save-button')
  })
})
