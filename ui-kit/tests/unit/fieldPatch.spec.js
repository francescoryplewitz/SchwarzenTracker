import { describe, expect, it, vi } from 'vitest'
import { reactive, ref } from 'vue'
import { useFieldPatch } from '../../src/composables/useFieldPatch.js'
import { rules } from '../../src/validation.js'

const errorTexts = {
  TOO_LONG: 'Der Name ist zu lang.',
  CONFLICT: 'Jemand anderes hat das geändert.'
}

// Returns a patch whose calls resolve or reject only when the test says so
const controlledPatch = () => {
  const calls = []
  const patch = vi.fn(payload => new Promise((resolve, reject) => calls.push({ payload, resolve, reject })))
  return { patch, calls }
}

const setup = (options = {}) => {
  const model = ref({ name: 'Bankdrücken', weight: 80 })
  const fieldPatch = useFieldPatch({
    model,
    patch: vi.fn().mockResolvedValue({}),
    errorText: code => errorTexts[code] ?? 'Speichern fehlgeschlagen.',
    ...options
  })
  return { model, fieldPatch }
}

// Edits a field the way an input does: through the bound update handler
const edit = (fieldPatch, field, value) => fieldPatch.bind(field)['onUpdate:modelValue'](value)

describe('useFieldPatch', () => {
  describe('bind', () => {
    it('binds value, handlers and state for an input', () => {
      const { fieldPatch } = setup({ rules: { name: [rules.required('Pflichtfeld')] } })

      const binding = fieldPatch.bind('name')

      expect(binding).toMatchObject({ modelValue: 'Bankdrücken', pending: false, errorMessage: '' })
      expect(binding.rules).toHaveLength(1)
      expect(typeof binding.onCommit).toBe('function')
    })

    it('leaves rules out for fields without rules', () => {
      const { fieldPatch } = setup()

      expect('rules' in fieldPatch.bind('weight')).toBe(false)
    })

    it('writes updates into the model and marks the field dirty', () => {
      const { model, fieldPatch } = setup()

      edit(fieldPatch, 'name', 'Schrägbank')

      expect(model.value.name).toBe('Schrägbank')
      expect(fieldPatch.stateFor('name').dirty).toBe(true)
      expect(fieldPatch.dirty.value).toBe(true)
    })

    it('works with a reactive model object', async () => {
      const model = reactive({ name: 'Alt' })
      const patch = vi.fn().mockResolvedValue({})
      const fieldPatch = useFieldPatch({ model, patch, errorText: code => code })

      edit(fieldPatch, 'name', 'Neu')
      await fieldPatch.bind('name').onCommit()

      expect(patch).toHaveBeenCalledWith({ name: 'Neu' })
    })
  })

  describe('commitField', () => {
    it('sends only the committed field and clears dirty on success', async () => {
      const patch = vi.fn().mockResolvedValue({})
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'name', 'Schrägbank')
      edit(fieldPatch, 'weight', 85)
      await fieldPatch.commitField('name')

      expect(patch.mock.calls).toEqual([[{ name: 'Schrägbank' }]])
      expect(fieldPatch.stateFor('name').dirty).toBe(false)
      expect(fieldPatch.stateFor('weight').dirty).toBe(true)
    })

    it('skips the request for an unchanged value', async () => {
      const patch = vi.fn().mockResolvedValue({})
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'name', 'Bankdrücken')
      await fieldPatch.commitField('name')
      edit(fieldPatch, 'weight', 90)
      await fieldPatch.commitField('weight')
      await fieldPatch.commitField('weight')

      expect(patch.mock.calls).toEqual([[{ weight: 90 }]])
      expect(fieldPatch.stateFor('name').dirty).toBe(false)
    })

    it('marks the field pending while the request runs', async () => {
      const { patch, calls } = controlledPatch()
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'name', 'Neu')
      const commit = fieldPatch.commitField('name')

      expect(fieldPatch.bind('name').pending).toBe(true)
      expect(fieldPatch.pending.value).toBe(true)
      calls[0].resolve({})
      await commit
      expect(fieldPatch.pending.value).toBe(false)
    })

    it('does not send the same value twice while it is in flight', async () => {
      const { patch, calls } = controlledPatch()
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'name', 'Neu')
      const first = fieldPatch.commitField('name')
      const second = fieldPatch.commitField('name')
      calls[0].resolve({})
      await Promise.all([first, second])

      expect(patch).toHaveBeenCalledTimes(1)
      expect(fieldPatch.stateFor('name').dirty).toBe(false)
    })

    it('validates before sending and keeps the field dirty with the rule message', async () => {
      const patch = vi.fn()
      const { fieldPatch } = setup({ patch, rules: { name: [rules.required('Bitte gib einen Namen ein.')] } })

      edit(fieldPatch, 'name', '')
      await fieldPatch.commitField('name')

      expect(patch).not.toHaveBeenCalled()
      expect(fieldPatch.stateFor('name')).toMatchObject({ dirty: true, errorMessage: 'Bitte gib einen Namen ein.' })
      expect(fieldPatch.hasErrors.value).toBe(true)
    })

    it('clears the error as soon as the field is edited again', async () => {
      const { fieldPatch } = setup({ rules: { name: [rules.required('Pflichtfeld')] } })

      edit(fieldPatch, 'name', '')
      await fieldPatch.commitField('name')
      edit(fieldPatch, 'name', 'Neu')

      expect(fieldPatch.bind('name').errorMessage).toBe('')
      expect(fieldPatch.hasErrors.value).toBe(false)
    })
  })

  describe('server errors', () => {
    it('maps the field error code of the field to text and keeps it dirty', async () => {
      const patch = vi.fn().mockRejectedValue({ code: 'VALIDATION_FAILED', fieldErrors: { name: 'TOO_LONG' } })
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'name', 'x'.repeat(300))
      await fieldPatch.commitField('name')

      expect(fieldPatch.stateFor('name')).toMatchObject({ pending: false, dirty: true, errorMessage: 'Der Name ist zu lang.' })
      expect(fieldPatch.errorMessages.value).toEqual(['Der Name ist zu lang.'])
    })

    it('falls back to the general error code', async () => {
      const patch = vi.fn().mockRejectedValue({ code: 'CONFLICT' })
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'weight', 90)
      await fieldPatch.commitField('weight')

      expect(fieldPatch.bind('weight').errorMessage).toBe('Jemand anderes hat das geändert.')
    })

    it('retries the same value after a failed request', async () => {
      const patch = vi.fn().mockRejectedValueOnce({ code: 'CONFLICT' }).mockResolvedValue({})
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'weight', 90)
      await fieldPatch.commitField('weight')
      await fieldPatch.commitField('weight')

      expect(patch).toHaveBeenCalledTimes(2)
      expect(fieldPatch.stateFor('weight')).toMatchObject({ dirty: false, errorMessage: '', error: null })
    })
  })

  describe('stale responses', () => {
    it('ignores an older success that arrives after a newer request', async () => {
      const { patch, calls } = controlledPatch()
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'weight', 85)
      const first = fieldPatch.commitField('weight')
      edit(fieldPatch, 'weight', 90)
      const second = fieldPatch.commitField('weight')

      calls[0].resolve({})
      await first
      expect(fieldPatch.stateFor('weight')).toMatchObject({ pending: true, dirty: true })

      calls[1].resolve({})
      await second
      expect(fieldPatch.stateFor('weight')).toMatchObject({ pending: false, dirty: false })
    })

    it('ignores an older error that arrives after a newer request', async () => {
      const { patch, calls } = controlledPatch()
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'weight', 85)
      const first = fieldPatch.commitField('weight')
      edit(fieldPatch, 'weight', 90)
      const second = fieldPatch.commitField('weight')

      calls[1].resolve({})
      await second
      calls[0].reject({ code: 'CONFLICT' })
      await first

      expect(fieldPatch.stateFor('weight')).toMatchObject({ pending: false, dirty: false, errorMessage: '' })
    })

    it('keeps the rule message when an older request fails after it', async () => {
      const { patch, calls } = controlledPatch()
      const { fieldPatch } = setup({ patch, rules: { name: [rules.required('Pflichtfeld')] } })

      edit(fieldPatch, 'name', 'Neu')
      const first = fieldPatch.commitField('name')
      edit(fieldPatch, 'name', '')
      await fieldPatch.commitField('name')
      calls[0].reject({ code: 'CONFLICT' })
      await first

      expect(fieldPatch.stateFor('name')).toMatchObject({ pending: false, dirty: true, errorMessage: 'Pflichtfeld' })
    })

    it('stays dirty when the field changed again while its request ran', async () => {
      const { patch, calls } = controlledPatch()
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'weight', 85)
      const commit = fieldPatch.commitField('weight')
      edit(fieldPatch, 'weight', 87)
      calls[0].resolve({})
      await commit

      expect(fieldPatch.stateFor('weight').dirty).toBe(true)
    })
  })

  describe('commitDirtyFields', () => {
    it('commits every dirty field with its own payload', async () => {
      const patch = vi.fn().mockResolvedValue({})
      const { fieldPatch } = setup({ patch })

      edit(fieldPatch, 'name', 'Neu')
      edit(fieldPatch, 'weight', 95)
      await fieldPatch.commitDirtyFields()

      expect(patch.mock.calls).toEqual([[{ name: 'Neu' }], [{ weight: 95 }]])
      expect(fieldPatch.dirty.value).toBe(false)
    })
  })
})
