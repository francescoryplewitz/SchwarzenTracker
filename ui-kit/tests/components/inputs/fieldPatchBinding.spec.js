import { describe, expect, it, vi } from 'vitest'
import { defineComponent, reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { mountWithQuasar } from '../../setup/mountWithQuasar.js'
import { UiNumberInput, UiTextInput, UiToggleInput } from '../../../src/components/inputs/index.js'
import { useFieldPatch } from '../../../src/composables/useFieldPatch.js'
import { useDirtyGuard } from '../../../src/composables/useDirtyGuard.js'
import { rules } from '../../../src/validation.js'
import { blurField } from './blurField.js'

const errorTexts = { TOO_LONG: 'Der Name ist zu lang.' }

// Mounts a form that binds kit inputs to useFieldPatch like an app page does
const mountForm = (patch = vi.fn().mockResolvedValue({})) => {
  const exercise = reactive({ name: 'Bankdrücken', restSeconds: 90, favorite: false })
  const fieldPatch = useFieldPatch({
    model: exercise,
    patch,
    rules: { restSeconds: [rules.required('Bitte gib eine Pause ein.')] },
    errorText: code => errorTexts[code] ?? 'Speichern fehlgeschlagen.'
  })
  const guard = useDirtyGuard({ fieldPatch })
  const ExerciseForm = defineComponent({
    name: 'ExerciseForm',
    components: { UiNumberInput, UiTextInput, UiToggleInput },
    setup: () => ({ fieldPatch }),
    template: `
      <ui-text-input v-bind="fieldPatch.bind('name')" label="Name" test-id="name" />
      <ui-number-input v-bind="fieldPatch.bind('restSeconds')" label="Pause" :decimals="0" test-id="rest" />
      <ui-toggle-input v-bind="fieldPatch.bind('favorite')" label="Favorit" test-id="favorite" />
    `
  })
  const { wrapper } = mountWithQuasar(ExerciseForm, { attachTo: document.body })
  return { wrapper, patch, guard }
}

const field = (wrapper, testId) => wrapper.get(`[data-test="${testId}"]`)

describe('kit inputs bound with useFieldPatch', () => {
  it('sends only the committed text field on blur', async () => {
    const { wrapper, patch } = mountForm()

    await field(wrapper, 'name').setValue('Schrägbank')
    await blurField(field(wrapper, 'name').element)

    expect(patch.mock.calls).toEqual([[{ name: 'Schrägbank' }]])
  })

  it('sends the parsed number on blur', async () => {
    const { wrapper, patch } = mountForm()

    await field(wrapper, 'rest').setValue('120')
    await blurField(field(wrapper, 'rest').element)

    expect(patch.mock.calls).toEqual([[{ restSeconds: 120 }]])
  })

  it('sends the toggle value on click', async () => {
    const { wrapper, patch } = mountForm()

    await field(wrapper, 'favorite').trigger('click')
    await flushPromises()

    expect(patch.mock.calls).toEqual([[{ favorite: true }]])
  })

  it('shows the mapped server field error in the error line', async () => {
    const { wrapper } = mountForm(vi.fn().mockRejectedValue({ code: 'VALIDATION_FAILED', fieldErrors: { name: 'TOO_LONG' } }))

    await field(wrapper, 'name').setValue('x'.repeat(300))
    await blurField(field(wrapper, 'name').element)

    expect(wrapper.get('[data-test="name-error"]').text()).toBe('Der Name ist zu lang.')
    expect(field(wrapper, 'name').attributes('aria-invalid')).toBe('true')
  })

  it('saves a typed number when leaving without a blur', async () => {
    const { wrapper, patch, guard } = mountForm()

    await field(wrapper, 'rest').setValue('75')

    expect(await guard.commitBeforeLeave()).toBe(true)
    expect(patch.mock.calls).toEqual([[{ restSeconds: 75 }]])
  })

  it('blocks leaving while a typed number breaks a rule', async () => {
    const { wrapper, patch, guard } = mountForm()

    await field(wrapper, 'rest').setValue('')
    await blurField(field(wrapper, 'rest').element)

    expect(wrapper.get('[data-test="rest-error"]').text()).toBe('Bitte gib eine Pause ein.')
    expect(await guard.commitBeforeLeave()).toBe(false)
    expect(patch).not.toHaveBeenCalled()
  })
})
