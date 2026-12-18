import { describe, expect, it } from 'vitest'
import { UiPageHeader } from '../../../src/components/surfaces/index.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountHeader = (props, slots) => mountWithQuasar(UiPageHeader, {
  props: { title: 'Übungen', ...props },
  slots
}).wrapper

describe('UiPageHeader', () => {
  it('renders only the large title by default', () => {
    const wrapper = mountHeader()

    expect(wrapper.find('h1[data-test="ui-page-header-title"]').text()).toBe('Übungen')
    expect(wrapper.find('[data-test="ui-page-header-start"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-page-header-end"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-page-header-eyebrow"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-page-header-subtitle"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-page-header-badges"]').exists()).toBe(false)
  })

  it('renders the badges slot under the title', () => {
    const wrapper = mountHeader({}, { badges: '<span data-test="day">Tag A</span>' })

    expect(wrapper.find('[data-test="ui-page-header-badges"] [data-test="day"]').text()).toBe('Tag A')
  })

  it('renders eyebrow and subtitle', () => {
    const wrapper = mountHeader({ eyebrow: 'Bibliothek', subtitle: '128 Übungen', testId: 'exercises' })

    expect(wrapper.find('[data-test="exercises-eyebrow"]').text()).toBe('Bibliothek')
    expect(wrapper.find('[data-test="exercises-eyebrow"]').classes()).toContain('ui-eyebrow')
    expect(wrapper.find('[data-test="exercises-subtitle"]').text()).toBe('128 Übungen')
  })

  it('places start, title and end in one row', () => {
    const wrapper = mountHeader({}, {
      start: '<button data-test="back">Zurück</button>',
      end: '<button data-test="add">Neu</button>'
    })

    const row = wrapper.find('.ui-page-header__row').element
    expect([...row.children].map(child => child.dataset.test)).toEqual([
      'ui-page-header-start', 'ui-page-header-title', 'ui-page-header-end'
    ])
    expect(wrapper.find('[data-test="ui-page-header-start"] [data-test="back"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="ui-page-header-end"] [data-test="add"]').exists()).toBe(true)
  })

  it('renders only the end slot next to the title when there is no start', () => {
    const wrapper = mountHeader({}, { end: '<button data-test="add">Neu</button>' })

    expect(wrapper.find('[data-test="ui-page-header-start"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="ui-page-header-end"] [data-test="add"]').exists()).toBe(true)
  })
})
