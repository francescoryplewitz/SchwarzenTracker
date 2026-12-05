# Vue Guidance

## 1. Page & Component Architecture

### Concept

```
┌─────────────────────────────────────────────────────┐
│  PAGE (e.g., ExercisesPage.vue)                     │
│  - Thin wrapper, minimal template                   │
│  - Holds reactive state (arrays, objects)           │
│  - Fetches data on mount                            │
│  - Passes references to child components            │
├─────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐                 │
│  │  Component A │  │  Component B │                 │
│  │  (Header)    │  │  (List)      │                 │
│  │              │  │              │                 │
│  │  - Display   │  │  - Receives  │                 │
│  │    only      │  │    list ref  │                 │
│  │              │  │  - Mutates   │                 │
│  │              │  │    directly  │                 │
│  └──────────────┘  └──────────────┘                 │
│                    ┌──────────────┐                 │
│                    │  Component C │                 │
│                    │  (Sheet)     │                 │
│                    │              │                 │
│                    │  - Receives  │                 │
│                    │    item ref  │                 │
│                    │  - Mutates   │                 │
│                    │    directly  │                 │
│                    └──────────────┘                 │
└─────────────────────────────────────────────────────┘
```

### Pages

Pages are **thin orchestration layers**. They:

- Live in `src/pages/`
- Are registered in the router
- Hold the **single source of truth** for data (reactive arrays/objects)
- Fetch data once on mount
- Pass **references** (not copies) to child components
- Contain minimal template code - delegate UI to components

```vue
<!-- src/pages/exercisesPage.vue -->
<template>
  <ui-page-header :title="t('exercises.title')" />
  <exercise-list :exercises="exercises" />
  <ui-action-button
    :label="t('exercises.create')"
    :icon="icons.action.add"
    @click="createOpen = true"
  />
  <exercise-create-sheet
    v-model="createOpen"
    :exercises="exercises"
  />
</template>

<script>
import { defineComponent, onMounted, ref } from 'vue'
import { UiActionButton, UiPageHeader, icons } from '@schwarzentracker/ui-kit'
import ExerciseList from 'components/exercise/exerciseList.vue'
import ExerciseCreateSheet from 'components/exercise/exerciseCreateSheet.vue'

export default defineComponent({
  name: 'ExercisesPage',
  components: { UiActionButton, UiPageHeader, ExerciseList, ExerciseCreateSheet },
  setup () {
    const exercises = ref([])
    const createOpen = ref(false)

    onMounted(async () => {
      const { data } = await api.get('/api/exercises')
      exercises.value = data
    })

    return { icons, exercises, createOpen }
  }
})
</script>
```

`api` and `t` come from the app.

### Components

Components are **reusable UI building blocks**. They:

- Live in `src/components/` (organized by feature)
- Receive data as **props** (references, not copies)
- **Mutate the received references directly** - no cloning, no emitting back
- Handle user interactions and API calls
- Push new items directly into received arrays after POST
- Are unaware of routing or global app state

```vue
<!-- src/components/exercise/exerciseList.vue -->
<template>
  <ui-data-table
    :rows="items"
    :columns="columns"
    :empty-title="t('exercises.empty')"
    :actions-label="t('common.actions')"
    @row-click="edit"
  >
    <template #actions="{ row }">
      <ui-data-table-actions
        :row="row"
        :label="t('common.actions')"
        :actions="[{ key: 'delete', label: t('common.delete'), icon: icons.action.delete, tone: 'negative' }]"
        @select="remove"
      />
    </template>
  </ui-data-table>
</template>

<script>
import { defineComponent, toRef } from 'vue'
import { UiDataTable, UiDataTableActions, defineColumns, icons } from '@schwarzentracker/ui-kit'

export default defineComponent({
  name: 'ExerciseList',
  components: { UiDataTable, UiDataTableActions },
  props: {
    exercises: { type: Array, required: true }
  },
  setup (props) {
    const items = toRef(props, 'exercises')
    const columns = defineColumns([{ name: 'name', label: t('exercises.name'), primary: true }])

    const edit = (exercise) => {
      // exercise IS the reference from the parent's array; open it in an edit sheet with useFieldPatch
    }

    const remove = async (key, exercise) => {
      await api.delete(`/api/exercises/${exercise.id}`)
      items.value.splice(items.value.indexOf(exercise), 1)
    }

    return { icons, items, columns, edit, remove }
  }
})
</script>
```

### Data Flow Rules

1. **Page owns the data** - only the page calls the initial GET
2. **Components receive references** - never clone props
3. **Mutations propagate automatically** - editing `props.exercise.name` updates the parent
4. **POST results get pushed** - after creating, push the response directly into the array
5. **No reload after changes** - never re-fetch lists after create/update/delete
6. **No emit chains for data** - data flows by reference, not by events

### When to Create a Component

Extract into a component when:
- UI section is **reusable** across pages
- Logic is **self-contained** (list, form, sheet)
- Template exceeds ~50 lines
- You need **testability** in isolation

Keep in page when:
- Logic is page-specific and small
- Extraction would create unnecessary indirection


## 2. Creating Pages

If not specified, ask the developer at which path the new page should be placed.

### 2.1 Theme (UI Kit)

Pages are composed from UI kit components (`ui-kit/ai-instructions/component-map.md`), starting with `UiPageHeader`. There is no page-local header, card or glass CSS.

- Dark is the default (Quasar `config: { dark: true }`). Light mode exists and is switched only through Quasar `Dark.set(false)`; never add a page-local theme class.
- Colors only through `--ui-*` role tokens (`--ui-bg`, `--ui-surface`, `--ui-text`, `--ui-text-muted`, `--ui-accent`, ...), never hex values or Quasar color classes. Role tokens switch with the mode, so one style works in both.
- Glass only on floating surfaces through kit components or `.ui-glass` / `.ui-glass--liquid`.
- Rules and token list: `ui-kit/ai-instructions/design-tokens.md`.

```scss
.exercise-list__meta {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
  padding: var(--ui-space-2) var(--ui-space-4);
}
```


## 3. Creating Components

- Always use the **Composition API**
- ESLint requires **multi-word component names** (`vue/multi-word-component-names`)

### Loading Indicators

Use the kit states: `loading` on `UiActionButton` and `UiDataTable`, `pending` on inputs (from `fieldPatch.bind`). The old `frontend/` loader utilities are not used.

### Existing Helpers

Before writing formatting functions (e.g., for currencies), check for existing helper methods and reuse them instead of duplicating functionality.

### Icon Buttons

Icon-only actions use `UiIconButton` with its required `label` (accessible name) and an icon from `icons`; no `title` attribute, no hover tooltips (mobile only):

```vue
<ui-icon-button
  :label="t('exercises.edit')"
  :icon="icons.action.edit"
  @click="edit"
/>
```

### Rich Text Display

Stored rich text renders with `v-sanitized-html` from `@schwarzentracker/ui-kit/rich-text`, never with `v-html`.

### Kit First

Use UI kit components first, then Quasar utilities. Only fall back to custom CSS (with `--ui-*` tokens) if neither fits; recurring patterns go into the kit (kit candidate rule in `AGENTS.md`).


## 4. Forms & Validation

### Create and Edit

- Create: a `UiSheet` with the minimum fields and an explicit create action (POST), then push the result into the parent list. No field PATCH before a real `id` exists.
- Edit: fields of an existing record autosave one by one through `useFieldPatch`; there is no separate edit mode and no save button.
- Details: create flow and commit rules in `ui-kit/ai-instructions/saving.md`.

### Validation

- Use `rules` from `@schwarzentracker/ui-kit/validation` and pass them through `useFieldPatch`; invalid fields send no PATCH.
- Details and 422 `fieldErrors`: `ui-kit/ai-instructions/validation.md`.

### Autosave

Autosave uses the commit events of the kit inputs and `useFieldPatch` (see `AGENTS.md`). Do not watch the `v-model` object with a debounce or a deep watcher. The PATCH sends only the committed field.

```vue
<ui-text-input
  v-bind="fieldPatch.bind('name')"
  :label="t('exercise.name')"
/>
<ui-toggle-input
  v-bind="fieldPatch.bind('favorite')"
  :label="t('exercise.favorite')"
/>
```

```js
const fieldPatch = useFieldPatch({
  model: props.exercise,
  patch: payload => api.patch(`/api/exercises/${props.exercise.id}`, payload),
  rules: { name: [rules.required(t('validation.required'))] },
  errorText: code => t(`apiError.${code}`)
})
```

Commit rules, `useDirtyGuard` and the full example: `ui-kit/ai-instructions/saving.md`.


## 5. Client State Management

### Autosave Pattern (Standard)

- The parent holds a reference to the original object (no cloning).
- The child receives this reference via props.
- The child creates a local ref using `toRef()` or `ref()` and mutates that.
- No clones, no draft objects, and no merge logic.

### Working with Props Correctly

**NEVER mutate `props.X` directly.** Vue props are read-only by design.

Instead, create a reactive reference in the child component:

```js
// Option 1: toRef (keeps reactivity link to parent)
const item = toRef(props, 'item')

// Option 2: ref (for objects passed by reference)
const items = ref(props.items)

// Now you can mutate:
item.value.name = 'New Name'        // Parent sees this change
items.value.push(newEntry)          // Parent sees this change
```

**Why this works:** JavaScript objects are passed by reference. When you do `ref(props.items)`, you're not cloning - you're creating a reactive wrapper around the same object. Mutations to properties inside that object propagate to the parent.

### Event Emits Only When Explicitly Requested

- Emit changes only when explicitly triggered (e.g., save/cancel flows).
- Do **not** emit default `update:` events in autosave scenarios.

### Object References Across Boundaries

When opening sheets or child components for creating or editing entries, always pass object references instead of cloning.

For edit operations, the sheet receives a direct reference to the item inside the parent list. Mutations performed inside the sheet update the same referenced instance.

Do not create detached copies unless explicitly required (e.g., for rollback scenarios).

### After POST (Create)

Use the object returned by the server response and push it directly into the array:

```js
const create = async (newItem) => {
  const { data } = await api.post('/api/items', newItem)
  props.items.push(data)
  sheetOpen.value = false
}
```

### After PATCH/PUT (Update)

Do not re-fetch the updated object. The edited object is already a reference to the item inside the array - it's already up to date.

Updates go through `useFieldPatch`: each PATCH sends only the committed field and the response is not merged into the model (`ui-kit/ai-instructions/saving.md`).

### After DELETE

Remove the item from the array by index or filter - never reload the full list.


## 6. Prohibitions

### ESLint Rules Are Never Disabled

**NEVER use `// eslint-disable` comments.** If ESLint complains, the code pattern is wrong.

Common mistake:
```js
// BAD - never do this
// eslint-disable-next-line vue/no-mutating-props
props.items.push(newItem)
```

Correct approach:
```js
// GOOD
const items = ref(props.items)
items.value.push(newItem)
```

### Internal Functions

**Forbidden:**
- Pre-checks like `if (!param) return`
- Type checks for internal parameters
- Error suppression

### Vue Components

**Forbidden:**
- Cloning objects when direct editing is possible
- Complex update/merge methods in the parent
- Event-emit architectures without explicit need
- Defensive patterns like:

```js
// WRONG - creates unnecessary local copy
const localCopy = JSON.parse(JSON.stringify(props.entry))
```

### Props Dogma Exception

The "props are read-only" rule is intentionally ignored when:
- It is an autosave scenario
- The parent is the single source of truth
- No cancel/draft functionality exists


## 7. Style

- Inputs and buttons come from the UI kit (`UiTextInput`, `UiActionButton`, `UiIconButton`, ...); do not style raw `q-input` or `q-btn`
- Icon-only buttons use `UiIconButton` with its required `label` (ARIA)
- Prefer kit components and Quasar utilities over custom CSS


## 8. Asset Imports

When importing static assets (images, fonts, etc.) in Vue components:

- **DO NOT** use `@/` alias for asset paths in `src` attributes
- **DO** import assets as ES modules using relative paths:

```vue
<template>
  <img :src="logoUrl" alt="Logo" />
</template>

<script>
import logoUrl from '../static/logo.png'

export default {
  setup() {
    return { logoUrl }
  }
}
</script>
```

This ensures Vite correctly resolves and bundles the asset with proper cache-busting hashes.
