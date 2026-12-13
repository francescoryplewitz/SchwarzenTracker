# Field-Based Saving

Editing an existing record autosaves single fields through commit events. Do not watch the model with a debounce or a deep watcher.

## Commit Events

- Text and number commit on blur or Enter, rich text on blur, only after a change and with valid rules.
- `UiNumberInput` emits `update:modelValue` while typing whenever the text parses (rounded to `decimals`, clamped to `min`/`max`), so `useFieldPatch` and the dirty guard see the value before the blur. Unparsable text emits nothing.
- Checkbox, toggle and single select commit immediately.
- Multi select commits once when its sheet closes (removing a chip commits immediately).
- `UiDateInput` and `UiNumberPickerSheet` commit on "done" only.
- Each commit sends a PATCH with only the committed field. Details per input: [component-map.md](./component-map.md).

## `useFieldPatch`

```js
const fieldPatch = useFieldPatch({ model, patch, rules, errorText })
```

| Option | Meaning |
| --- | --- |
| `model` | Ref or reactive record; mutated directly, never cloned |
| `patch(payload)` | Injected by the app (API client, offline store). Receives `{ [field]: value }`, returns a promise. On failure it rejects with the API error body `{ code, fieldErrors? }` |
| `rules` | Optional `{ field: [rule, ...] }`, see [validation.md](./validation.md) |
| `errorText(code)` | Maps an error code to fixed user text (German with "Du" / English). Never show server messages |

The composable knows neither API nor store. It returns:

- `bind(field)`: spread with `v-bind` onto a kit input; passes `modelValue`, `onUpdate:modelValue`, `onCommit`, `pending`, `errorMessage` and `rules` (only if set).
- `commitField(field)`, `commitDirtyFields()`, `stateFor(field)` (`{ pending, dirty, error, errorMessage }`).
- Computed `dirty`, `pending`, `hasErrors`, `errorMessages`.

Behavior:

- Invalid values send no request; the rule message is shown at the field and the field stays dirty. A rule failure also makes a running request of that field stale, so its response cannot clear the message.
- Unchanged values are skipped; stale responses per field are dropped.
- `commitField` returns the promise of the save: if the same value is already being saved, it returns the running request instead of sending a second one.
- The PATCH response is not merged into the model.
- On failure the field shows `errorText(fieldErrors[field] ?? code)` and stays dirty for a retry.

## `useDirtyGuard`

```js
const dirtyGuard = useDirtyGuard({ fieldPatch, onBlocked: messages => {} })
```

`commitBeforeLeave()` commits all dirty fields, waits for running saves (a pending field stays dirty) and resolves only after they finish; it resolves `false` while errors remain, including a save that fails during the wait (`onBlocked` receives the messages). Use it as `UiSheet :before-close` or in `onBeforeRouteLeave`.

## Example

```vue
<template>
  <ui-text-input
    v-bind="fieldPatch.bind('name')"
    :label="t('exercise.name')"
  />
  <ui-number-input
    v-bind="fieldPatch.bind('restSeconds')"
    :label="t('exercise.rest')"
    :unit-label="t('unit.seconds')"
    :decimals="0"
  />
  <ui-toggle-input
    v-bind="fieldPatch.bind('favorite')"
    :label="t('exercise.favorite')"
  />
</template>

<script>
import { defineComponent } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { UiNumberInput, UiTextInput, UiToggleInput, useDirtyGuard, useFieldPatch } from '@schwarzentracker/ui-kit'
import { rules } from '@schwarzentracker/ui-kit/validation'

export default defineComponent({
  name: 'ExerciseForm',
  components: { UiNumberInput, UiTextInput, UiToggleInput },
  props: { exercise: { type: Object, required: true } },

  setup (props) {
    const fieldPatch = useFieldPatch({
      model: props.exercise,
      patch: payload => api.patch(`/api/exercises/${props.exercise.id}`, payload),
      rules: { name: [rules.required(t('validation.required'))] },
      errorText: code => t(`apiError.${code}`)
    })
    const dirtyGuard = useDirtyGuard({ fieldPatch })
    onBeforeRouteLeave(() => dirtyGuard.commitBeforeLeave())

    return { fieldPatch }
  }
})
</script>
```

`api` and `t` come from the app (Etappe 2). For UI-only demos pass `patch: () => Promise.resolve()`.

## Create Flow

No field PATCH before a real `id` exists. Create with a POST (sheet with an explicit create action when minimum data is required), push the result into the parent list, then edit through `useFieldPatch`.
