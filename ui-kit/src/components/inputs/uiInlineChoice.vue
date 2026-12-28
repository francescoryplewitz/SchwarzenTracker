<template>
  <div
    class="ui-inline-choice"
    role="radiogroup"
    :aria-label="label"
    :data-test="testId"
  >
    <q-icon
      class="ui-inline-choice__icon"
      :name="icon"
    />
    <button
      v-for="option in options"
      :key="option.value"
      type="button"
      role="radio"
      class="ui-inline-choice__option"
      :class="{ 'ui-inline-choice__option--selected': option.value === modelValue }"
      :aria-checked="option.value === modelValue ? 'true' : 'false'"
      :disabled="disable"
      :data-test="`${testId}-${option.value}`"
      @click="$emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script>
import { defineComponent } from 'vue'

// Two or three short options as plain text in one line, e.g. the language in UiSideMenu; no capsule, the chosen one is
// white and medium. On a page UiTabPill or UiChoiceChip fit better
export default defineComponent({
  name: 'UiInlineChoice',

  props: {
    modelValue: { type: [String, Number], default: null },
    label: { type: String, required: true },
    icon: { type: String, required: true },
    // { value, label }
    options: { type: Array, required: true },
    disable: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-inline-choice' }
  },

  emits: ['update:modelValue']
})
</script>

<style lang="scss">
.ui-inline-choice {
  display: flex;
  align-items: center;
  min-height: var(--ui-row-height);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.ui-inline-choice__icon {
  flex: none;
  margin-right: var(--ui-space-small);
  font-size: 22px;
}

.ui-inline-choice__option {
  min-height: var(--ui-row-height);
  padding: 0 var(--ui-space-small);
  border: 0;
  border-radius: var(--ui-radius);
  background: transparent;
  color: var(--ui-text-muted);
  font: inherit;
  cursor: pointer;

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: -2px;
  }
}

.ui-inline-choice__option--selected {
  color: var(--ui-text);
  font-weight: var(--ui-weight-medium);
}
</style>
