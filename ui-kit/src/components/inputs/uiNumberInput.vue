<template>
  <ui-field-frame
    class="ui-number-input"
    :label="label"
    :input-id="inputId"
    :error-message="shownError"
    :test-id="testId"
  >
    <template #default="{ aria }">
      <q-input
        v-bind="aria"
        :for="inputId"
        :model-value="text"
        borderless
        hide-bottom-space
        inputmode="decimal"
        input-class="ui-num"
        :placeholder="placeholder"
        :disable="disable"
        :loading="pending"
        :data-test="testId"
        @update:model-value="updateText"
        @blur="commitValue"
        @keydown.enter="commitValue"
      >
        <template
          v-if="unitLabel !== ''"
          #append
        >
          <span
            class="ui-number-input__unit"
            :data-test="`${testId}-unit`"
          >{{ unitLabel }}</span>
        </template>
      </q-input>
    </template>
  </ui-field-frame>
</template>

<script>
import { computed, defineComponent, inject, ref, useId } from 'vue'
import { useUiFormat } from '../../composables/useUiFormat.js'
import { uiLocaleKey } from '../../plugin.js'
import { validate } from '../../validation.js'
import UiFieldFrame from './uiFieldFrame.vue'

const roundTo = (value, decimals) => decimals === undefined
  ? value
  : Math.round(value * 10 ** decimals) / 10 ** decimals

export default defineComponent({
  name: 'UiNumberInput',

  components: { UiFieldFrame },

  props: {
    modelValue: { type: Number, default: null },
    label: { type: String, required: true },
    placeholder: { type: String, default: '' },
    unitLabel: { type: String, default: '' },
    decimals: { type: Number, default: undefined },
    min: { type: Number, default: -Infinity },
    max: { type: Number, default: Infinity },
    rules: { type: Array, default: () => [] },
    errorMessage: { type: String, default: '' },
    pending: { type: Boolean, default: false },
    disable: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-number-input' }
  },

  emits: ['update:modelValue', 'commit'],

  setup (props, { emit }) {
    const locale = inject(uiLocaleKey)
    const { parseNumber } = useUiFormat()
    const inputId = useId()
    // Text typed since the last commit; null shows the formatted model value
    const draft = ref(null)
    const ruleMessage = ref('')
    const shownError = computed(() => props.errorMessage || ruleMessage.value)

    // No digit grouping in the field, so "1250,5" parses back to the same number
    const formatValue = value => new Intl.NumberFormat(locale.value, {
      useGrouping: false,
      minimumFractionDigits: props.decimals,
      maximumFractionDigits: props.decimals ?? 20
    }).format(value)

    const text = computed(() => draft.value ?? (props.modelValue === null ? '' : formatValue(props.modelValue)))

    const normalize = (value) => {
      if (value === null) {
        return null
      }
      return Math.min(props.max, Math.max(props.min, roundTo(value, props.decimals)))
    }

    // Parsable text reaches the model right away, so a dirty guard sees it before the blur
    const updateText = (value) => {
      draft.value = value
      ruleMessage.value = ''
      const number = normalize(parseNumber(value))
      if (!Number.isNaN(number)) {
        emit('update:modelValue', number)
      }
    }

    const commitValue = () => {
      if (draft.value === null) {
        return
      }
      const result = validate(normalize(parseNumber(draft.value)), props.rules)
      ruleMessage.value = result === true ? '' : result
      if (result !== true) {
        return
      }
      draft.value = null
      emit('commit')
    }

    return { inputId, shownError, text, updateText, commitValue }
  }
})
</script>

<style lang="scss">
.ui-number-input .q-field__native {
  font-weight: var(--ui-weight-medium);
}

.ui-number-input__unit {
  display: flex;
  align-items: center;
  height: 24px;
  padding-left: 10px;
  border-left: 1px solid var(--ui-line);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-14);
}
</style>
