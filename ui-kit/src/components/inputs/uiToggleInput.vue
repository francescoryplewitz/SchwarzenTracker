<template>
  <div
    class="ui-toggle-input"
    :class="{ 'ui-toggle-input--error': errorMessage !== '' }"
  >
    <q-toggle
      class="ui-toggle-input__control"
      color="primary"
      left-label
      :model-value="modelValue"
      :disable="disable"
      :aria-busy="pending"
      :aria-label="label"
      :aria-invalid="errorMessage !== '' || undefined"
      :aria-describedby="describedBy"
      :data-test="testId"
      @update:model-value="updateValue"
    >
      <span class="ui-toggle-input__text">
        <span class="ui-toggle-input__label">{{ label }}</span>
        <span
          v-if="description !== ''"
          :id="`${controlId}-description`"
          class="ui-toggle-input__description"
        >{{ description }}</span>
      </span>
    </q-toggle>
    <div
      v-if="errorMessage !== ''"
      :id="`${controlId}-error`"
      class="ui-toggle-input__error"
      role="alert"
      :data-test="`${testId}-error`"
    >
      {{ errorMessage }}
    </div>
  </div>
</template>

<script>
import { computed, defineComponent, useId } from 'vue'

export default defineComponent({
  name: 'UiToggleInput',

  props: {
    modelValue: { type: Boolean, default: false },
    label: { type: String, required: true },
    description: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
    pending: { type: Boolean, default: false },
    disable: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-toggle-input' }
  },

  emits: ['update:modelValue', 'commit'],

  setup (props, { emit }) {
    const controlId = useId()
    // The label stays the name; description and error are read as its description
    const describedBy = computed(() => [
      props.description !== '' && `${controlId}-description`,
      props.errorMessage !== '' && `${controlId}-error`
    ].filter(Boolean).join(' ') || undefined)

    const updateValue = (value) => {
      emit('update:modelValue', value)
      emit('commit')
    }

    return { controlId, describedBy, updateValue }
  }
})
</script>

<style lang="scss">
.ui-toggle-input .q-toggle {
  display: flex;
  justify-content: space-between;
  gap: var(--ui-space-3);
  width: 100%;
  min-height: var(--ui-touch-min);
}

.ui-toggle-input .q-toggle__label {
  padding: 0;
}

.ui-toggle-input__label {
  display: block;
  color: var(--ui-text);
  font-size: var(--ui-font-15);
}

.ui-toggle-input__description {
  display: block;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
}

// iOS-like switch: 51 × 31 track, 27px white thumb
.ui-toggle-input .q-toggle__inner {
  width: 51px;
  min-width: 51px;
  height: 31px;
  padding: 0;
  font-size: 31px;
}

.ui-toggle-input .q-toggle__track {
  height: 31px;
  margin: 0;
  border-radius: var(--ui-radius-pill);
  background: var(--ui-line-strong);
  opacity: 1;
}

.ui-toggle-input .q-toggle__inner--truthy .q-toggle__track {
  background: var(--ui-accent);
}

.ui-toggle-input .q-toggle__thumb {
  top: 2px;
  left: 2px;
  width: 27px;
  height: 27px;

  &::after {
    background: var(--ui-white);
    box-shadow: 0 2px 4px rgba(4, 13, 22, 0.25);
  }

  &::before {
    display: none;
  }
}

.ui-toggle-input .q-toggle__inner--truthy .q-toggle__thumb {
  left: 22px;
}

.ui-toggle-input__error {
  margin-top: 6px;
  color: var(--ui-negative);
  font-size: var(--ui-font-12);
}
</style>
