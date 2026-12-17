<template>
  <div
    class="ui-field"
    :class="{ 'ui-field--error': errorMessage !== '' }"
  >
    <label
      :id="`${inputId}-label`"
      class="ui-field__label"
      :for="inputId"
    >{{ label }}</label>
    <slot :aria="aria" />
    <div
      v-if="errorMessage !== ''"
      :id="errorId"
      class="ui-field__error"
      role="alert"
      :data-test="`${testId}-error`"
    >
      <q-icon :name="icons.status.infoOutline" />
      {{ errorMessage }}
    </div>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { icons } from '../../constants/icons.js'

// Internal frame shared by text, number and date input: label above, filled control, error line below
export default defineComponent({
  name: 'UiFieldFrame',

  props: {
    label: { type: String, required: true },
    inputId: { type: String, required: true },
    errorMessage: { type: String, required: true },
    testId: { type: String, required: true }
  },

  // `aria` goes onto the control: marks it invalid and links the visible error line
  setup (props) {
    const errorId = computed(() => `${props.inputId}-error`)
    const aria = computed(() => props.errorMessage === ''
      ? {}
      : { 'aria-invalid': 'true', 'aria-describedby': errorId.value })

    return { icons, errorId, aria }
  }
})
</script>

<style lang="scss">
.ui-field__label {
  display: block;
  margin: 0 0 var(--ui-space-small);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-regular);
}

.ui-field .q-field__control {
  min-height: 48px;
  height: auto;
  padding: 0 var(--ui-space-large);
  border: 1px solid var(--ui-line);
  border-radius: var(--ui-radius);
  background: var(--ui-surface);
  transition: border-color 0.15s, box-shadow 0.15s;

  &::before,
  &::after {
    display: none;
  }
}

.ui-field .q-field__marginal {
  height: 46px;
  color: var(--ui-text-muted);
  font-size: 20px;
}

.ui-field .q-field__native {
  min-height: 46px;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.ui-field .q-field__native::placeholder {
  color: var(--ui-text-muted);
  opacity: 1;
}

.ui-field .q-field--focused .q-field__control {
  border-color: var(--ui-accent);
  box-shadow: 0 0 0 3px var(--ui-accent-soft);
}

.ui-field--error {
  .ui-field__label,
  .q-field__marginal {
    color: var(--ui-negative);
  }

  .q-field__control,
  .q-field--focused .q-field__control {
    border-color: var(--ui-negative);
    background: var(--ui-negative-soft);
    box-shadow: none;
  }
}

.ui-field__error {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  margin: var(--ui-space-small) 0 0;
  color: var(--ui-negative);
  font-size: var(--ui-font-text);

  .q-icon {
    font-size: 14px;
  }
}
</style>
