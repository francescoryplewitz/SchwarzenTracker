<template>
  <div
    class="ui-checkbox-input"
    :class="{ 'ui-checkbox-input--error': errorMessage !== '' }"
  >
    <q-checkbox
      class="ui-checkbox-input__control"
      color="primary"
      :model-value="modelValue"
      :disable="disable"
      :aria-busy="pending"
      :aria-label="label"
      :aria-invalid="errorMessage !== '' || undefined"
      :aria-describedby="describedBy"
      :data-test="testId"
      @update:model-value="updateValue"
    >
      <span class="ui-checkbox-input__text">
        <span class="ui-checkbox-input__label">{{ label }}</span>
        <span
          v-if="description !== ''"
          :id="`${controlId}-description`"
          class="ui-checkbox-input__description"
        >{{ description }}</span>
      </span>
    </q-checkbox>
    <div
      v-if="errorMessage !== ''"
      :id="`${controlId}-error`"
      class="ui-checkbox-input__error"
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
  name: 'UiCheckboxInput',

  props: {
    modelValue: { type: Boolean, default: false },
    label: { type: String, required: true },
    description: { type: String, default: '' },
    errorMessage: { type: String, default: '' },
    pending: { type: Boolean, default: false },
    disable: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-checkbox-input' }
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
.ui-checkbox-input .q-checkbox {
  align-items: flex-start;
}

.ui-checkbox-input .q-checkbox__inner {
  width: 22px;
  min-width: 22px;
  height: 22px;
  margin-top: 1px;
  font-size: 22px;
  color: var(--ui-line-strong);

  &::before {
    display: none;
  }
}

.ui-checkbox-input .q-checkbox__bg {
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  border-width: 1.5px;
  border-radius: 6px;
}

.ui-checkbox-input .q-checkbox__svg {
  color: var(--ui-on-tone);
}

.ui-checkbox-input .q-checkbox__label {
  padding: 0 0 0 var(--ui-space-3);
}

.ui-checkbox-input__label {
  display: block;
  color: var(--ui-text);
  font-size: var(--ui-font-15);
}

.ui-checkbox-input__description {
  display: block;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-13);
  line-height: 1.4;
}

.ui-checkbox-input--error .q-checkbox__inner {
  color: var(--ui-negative);
}

.ui-checkbox-input__error {
  margin: 6px 0 0 34px;
  color: var(--ui-negative);
  font-size: var(--ui-font-12);
}
</style>
