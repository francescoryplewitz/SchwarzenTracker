import { describe, expect, it } from 'vitest'
import { UiInlineChoice } from '../../../src/components/inputs/index.js'
import { icons } from '../../../src/constants/icons.js'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'

const mountChoice = props => mountWithQuasar(UiInlineChoice, {
  props: {
    modelValue: 'de',
    label: 'Sprache',
    icon: icons.navigation.language,
    options: [{ value: 'de', label: 'Deutsch' }, { value: 'en', label: 'English' }],
    ...props
  }
}).wrapper

describe('UiInlineChoice', () => {
  it('marks the chosen option of a named group', () => {
    const wrapper = mountChoice()

    expect(wrapper.find('[role="radiogroup"]').attributes('aria-label')).toBe('Sprache')
    expect(wrapper.find('[data-test="ui-inline-choice-de"]').attributes('aria-checked')).toBe('true')
    expect(wrapper.find('[data-test="ui-inline-choice-en"]').attributes('aria-checked')).toBe('false')
  })

  it('emits the tapped option', async () => {
    const wrapper = mountChoice()

    await wrapper.find('[data-test="ui-inline-choice-en"]').trigger('click')

    expect(wrapper.emitted('update:modelValue')).toEqual([['en']])
  })

  it('locks every option while disabled', () => {
    const wrapper = mountChoice({ disable: true })

    expect(wrapper.findAll('button:disabled')).toHaveLength(2)
  })
})
