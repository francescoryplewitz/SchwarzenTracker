import { describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { useFieldPatch } from '../../src/composables/useFieldPatch.js'
import { useDirtyGuard } from '../../src/composables/useDirtyGuard.js'
import { rules } from '../../src/validation.js'

// Returns a patch whose calls resolve or reject only when the test says so
const controlledPatch = () => {
  const calls = []
  const patch = vi.fn(payload => new Promise((resolve, reject) => calls.push({ payload, resolve, reject })))
  return { patch, calls }
}

const setup = ({ patch = vi.fn().mockResolvedValue({}), onBlocked } = {}) => {
  const fieldPatch = useFieldPatch({
    model: ref({ name: 'Bankdrücken' }),
    patch,
    rules: { name: [rules.required('Bitte gib einen Namen ein.')] },
    errorText: () => 'Speichern fehlgeschlagen.'
  })
  const guard = useDirtyGuard({ fieldPatch, onBlocked })
  const editName = value => fieldPatch.bind('name')['onUpdate:modelValue'](value)
  return { patch, fieldPatch, guard, editName }
}

describe('useDirtyGuard', () => {
  it('allows leaving without sending anything when nothing is dirty', async () => {
    const { patch, guard } = setup()

    expect(await guard.commitBeforeLeave()).toBe(true)
    expect(patch).not.toHaveBeenCalled()
  })

  it('commits open fields before allowing to leave', async () => {
    const { patch, guard, editName } = setup()

    editName('Schrägbank')

    expect(await guard.commitBeforeLeave()).toBe(true)
    expect(patch).toHaveBeenCalledWith({ name: 'Schrägbank' })
  })

  it('blocks leaving and reports the messages when a field stays invalid', async () => {
    const onBlocked = vi.fn()
    const { patch, guard, editName } = setup({ onBlocked })

    editName('')

    expect(await guard.commitBeforeLeave()).toBe(false)
    expect(patch).not.toHaveBeenCalled()
    expect(onBlocked).toHaveBeenCalledWith(['Bitte gib einen Namen ein.'])
  })

  it('blocks leaving when the save fails, also without an onBlocked handler', async () => {
    const { guard, editName } = setup({ patch: vi.fn().mockRejectedValue({ code: 'INTERNAL_ERROR' }) })

    editName('Schrägbank')

    expect(await guard.commitBeforeLeave()).toBe(false)
  })

  it('waits for a running save and blocks leaving when it fails', async () => {
    const { patch, calls } = controlledPatch()
    const { fieldPatch, guard, editName } = setup({ patch })

    editName('Schrägbank')
    const commit = fieldPatch.commitField('name')
    const leave = guard.commitBeforeLeave()
    calls[0].reject({ code: 'INTERNAL_ERROR' })
    await commit

    expect(await leave).toBe(false)
    expect(patch).toHaveBeenCalledTimes(1)
  })
})
