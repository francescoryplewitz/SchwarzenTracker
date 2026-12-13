import { computed, reactive, unref } from 'vue'
import { validate } from '../validation.js'

const signature = value => JSON.stringify(value)

// Saves single fields of `model` through the injected `patch(payload)`.
// `patch` may reject with `{ code, fieldErrors }`; `errorText(code)` maps codes to the visible text.
export function useFieldPatch ({ model, patch, rules = {}, errorText }) {
  const target = () => unref(model)
  const states = reactive({})
  const committed = {}
  const inFlight = {}
  const requests = {}
  const sequences = {}

  const stateFor = (field) => {
    if (!(field in states)) {
      states[field] = { pending: false, dirty: false, error: null, errorMessage: '' }
      committed[field] = signature(target()[field])
    }
    return states[field]
  }

  const setError = (state, error, message) => {
    state.pending = false
    state.dirty = true
    state.error = error
    state.errorMessage = message
  }

  const setValue = (field, value) => {
    const state = stateFor(field)
    target()[field] = value
    state.dirty = signature(value) !== committed[field]
    state.error = null
    state.errorMessage = ''
  }

  const unchanged = (field, valueSignature) => valueSignature === (states[field].pending ? inFlight[field] : committed[field])

  const send = async (field, value, valueSignature) => {
    const state = states[field]
    const sequence = (sequences[field] ?? 0) + 1
    sequences[field] = sequence
    inFlight[field] = valueSignature
    state.pending = true
    state.error = null
    state.errorMessage = ''
    try {
      await patch({ [field]: value })
      if (sequences[field] !== sequence) {
        return
      }
      committed[field] = valueSignature
      state.pending = false
      state.dirty = signature(target()[field]) !== valueSignature
    } catch (error) {
      if (sequences[field] === sequence) {
        setError(state, error, errorText(error.fieldErrors?.[field] ?? error.code))
      }
    }
  }

  const commitField = async (field) => {
    const state = stateFor(field)
    const value = target()[field]
    const result = validate(value, rules[field] ?? [])
    if (result !== true) {
      // A response to an older request must not replace the rule message
      sequences[field] = (sequences[field] ?? 0) + 1
      setError(state, new Error(result), result)
      return
    }
    const valueSignature = signature(value)
    if (unchanged(field, valueSignature)) {
      state.dirty = state.pending
      return requests[field]
    }
    requests[field] = send(field, value, valueSignature)
    return requests[field]
  }

  const commitDirtyFields = () => Promise.all(Object.keys(states)
    .filter(field => states[field].dirty)
    .map(commitField))

  const bind = (field) => {
    const state = stateFor(field)
    return {
      modelValue: target()[field],
      'onUpdate:modelValue': value => setValue(field, value),
      onCommit: () => commitField(field),
      pending: state.pending,
      errorMessage: state.errorMessage,
      ...(field in rules ? { rules: rules[field] } : {})
    }
  }

  const fieldStates = () => Object.values(states)
  const dirty = computed(() => fieldStates().some(state => state.dirty))
  const pending = computed(() => fieldStates().some(state => state.pending))
  const hasErrors = computed(() => fieldStates().some(state => state.error != null))
  const errorMessages = computed(() => fieldStates().map(state => state.errorMessage).filter(Boolean))

  return { bind, commitField, commitDirtyFields, stateFor, dirty, pending, hasErrors, errorMessages }
}
