<template>
  <ui-sheet
    :model-value="open"
    :title="title"
    :close-label="closeLabel"
    :test-id="testId"
    @update:model-value="$emit('update:open', $event)"
  >
    <div class="ui-number-picker-sheet__display">
      <input
        v-if="editing"
        ref="input"
        v-model="text"
        class="ui-number-picker-sheet__input ui-num"
        type="text"
        inputmode="decimal"
        :placeholder="directInputHint"
        :aria-label="directInputHint"
        :data-test="`${testId}-input`"
        @keydown.enter="$event.target.blur()"
        @blur="applyText"
      >
      <button
        v-else
        type="button"
        class="ui-number-picker-sheet__value"
        :aria-label="directInputHint"
        :data-test="`${testId}-display`"
        @click="startEditing"
      >
        <span class="ui-number-picker-sheet__number ui-num">{{ formatValue(value) }}</span>
        <span
          class="ui-number-picker-sheet__unit"
          :data-test="`${testId}-unit`"
        >{{ unitLabel }}</span>
        <q-icon
          class="ui-number-picker-sheet__edit"
          :name="icons.action.edit"
        />
      </button>
    </div>
    <p
      v-if="hint !== ''"
      class="ui-number-picker-sheet__hint"
      :data-test="`${testId}-hint`"
    >
      {{ hint }}
    </p>
    <div
      class="ui-number-picker-sheet__wheels"
      :class="{ 'ui-number-picker-sheet__wheels--dual': dual }"
    >
      <div
        class="ui-number-picker-sheet__band"
        aria-hidden="true"
      />
      <template v-if="dual">
        <ui-wheel
          class="ui-number-picker-sheet__wheel--integer"
          :model-value="parts.integer"
          :values="integers"
          :aria-label="integerLabel"
          :test-id="`${testId}-integer`"
          @update:model-value="value = snap($event + parts.fraction)"
        />
        <span
          class="ui-number-picker-sheet__separator ui-num"
          aria-hidden="true"
        >{{ decimalSeparator }}</span>
        <ui-wheel
          class="ui-number-picker-sheet__wheel--fraction"
          :model-value="parts.fraction"
          :values="fractions"
          :aria-label="fractionLabel"
          :formatter="fraction => formatFraction(fraction, step)"
          :test-id="`${testId}-fraction`"
          @update:model-value="value = snap(parts.integer + $event)"
        />
      </template>
      <ui-wheel
        v-else
        v-model="value"
        :values="singleValues"
        :aria-label="title"
        :formatter="formatValue"
        :test-id="`${testId}-wheel`"
      />
      <span
        class="ui-number-picker-sheet__band-unit"
        aria-hidden="true"
      >{{ unitLabel }}</span>
    </div>
    <template #header-actions>
      <ui-action-button
        :label="doneLabel"
        :data-test="`${testId}-done`"
        @click="done"
      />
    </template>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, inject, nextTick, ref, useTemplateRef, watch } from 'vue'
import { icons } from '../../constants/icons.js'
import { useUiFormat } from '../../composables/useUiFormat.js'
import { uiLocaleKey } from '../../plugin.js'
import UiActionButton from '../actions/uiActionButton.vue'
import UiSheet from '../surfaces/uiSheet.vue'
import UiWheel from './uiWheel.vue'
import { formatFraction, fractionValues, integerValues, isValidStep, snapValue, splitValue, stepDigits, stepValues } from './pickerValues.js'

export default defineComponent({
  name: 'UiNumberPickerSheet',

  components: { UiActionButton, UiSheet, UiWheel },

  props: {
    modelValue: { type: Number, required: true },
    open: { type: Boolean, default: false },
    title: { type: String, required: true },
    unitLabel: { type: String, required: true },
    min: { type: Number, required: true },
    max: { type: Number, required: true },
    // Below 1 it must divide 1 (0.5, 0.25, 0.1), see pickerValues.js
    step: { type: Number, required: true, validator: isValidStep },
    doneLabel: { type: String, required: true },
    closeLabel: { type: String, required: true },
    directInputHint: { type: String, required: true },
    // Accessible names of the two wheels when step < 1; a single wheel is named by title
    integerLabel: { type: String, required: true },
    fractionLabel: { type: String, required: true },
    hint: { type: String, default: '' },
    testId: { type: String, default: 'ui-number-picker-sheet' }
  },

  emits: ['update:modelValue', 'update:open', 'commit'],

  setup (props, { emit }) {
    const locale = inject(uiLocaleKey)
    const { parseNumber } = useUiFormat()
    const input = useTemplateRef('input')
    const snap = value => snapValue(value, props)
    // Value on the wheels; only "Fertig" hands it to the model
    const value = ref(snap(props.modelValue))
    const editing = ref(false)
    const text = ref('')

    const dual = computed(() => props.step < 1)
    const parts = computed(() => splitValue(value.value, props.step))
    const integers = computed(() => integerValues(props))
    const fractions = computed(() => fractionValues(props.step))
    const singleValues = computed(() => stepValues(props))

    // No digit grouping, so the direct input parses the text back to the same number
    const formatValue = number => new Intl.NumberFormat(locale.value, {
      useGrouping: false,
      maximumFractionDigits: stepDigits(props.step)
    }).format(number)

    const decimalSeparator = computed(() => new Intl.NumberFormat(locale.value)
      .formatToParts(1.5)
      .find(part => part.type === 'decimal').value)

    watch(() => props.open, (open) => {
      if (open) {
        value.value = snap(props.modelValue)
        editing.value = false
      }
    })

    const startEditing = async () => {
      text.value = formatValue(value.value)
      editing.value = true
      await nextTick()
      input.value.focus()
      input.value.select()
    }

    const applyText = () => {
      const parsed = parseNumber(text.value)
      if (parsed !== null && !Number.isNaN(parsed)) {
        value.value = snap(parsed)
      }
      editing.value = false
    }

    const done = () => {
      if (value.value !== props.modelValue) {
        emit('update:modelValue', value.value)
      }
      emit('commit')
      emit('update:open', false)
    }

    return {
      icons,
      formatFraction,
      snap,
      value,
      editing,
      text,
      dual,
      parts,
      integers,
      fractions,
      singleValues,
      formatValue,
      decimalSeparator,
      startEditing,
      applyText,
      done
    }
  }
})
</script>

<style lang="scss">
.ui-number-picker-sheet__display {
  display: flex;
  justify-content: center;
  min-height: 52px;
  padding-top: var(--ui-space-1);
}

.ui-number-picker-sheet__value {
  display: inline-flex;
  align-items: baseline;
  gap: var(--ui-space-2);
  min-height: var(--ui-touch-min);
  padding: 0 var(--ui-space-2);
  border: 0;
  background: none;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  cursor: text;
}

.ui-number-picker-sheet__number {
  padding: 0 2px;
  border-bottom: 1.5px dashed var(--ui-accent);
  font-size: var(--ui-font-28);
  font-weight: var(--ui-weight-light);
}

.ui-number-picker-sheet__unit {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-17);
}

.ui-number-picker-sheet__edit {
  color: var(--ui-accent-text);
  font-size: var(--ui-font-16);
}

.ui-number-picker-sheet__input {
  width: 10ch;
  min-height: var(--ui-touch-min);
  padding: 0 var(--ui-space-2);
  border: 0;
  border-bottom: 1.5px solid var(--ui-accent);
  outline: none;
  background: none;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-28);
  font-weight: var(--ui-weight-light);
  text-align: center;
}

.ui-number-picker-sheet__hint {
  margin: 0 0 var(--ui-space-2);
  color: var(--ui-text-muted);
  font-size: var(--ui-font-12);
  text-align: center;
}

.ui-number-picker-sheet__wheels {
  position: relative;
  display: grid;
  grid-template-columns: 1fr;
  padding: 0 64px;
}

.ui-number-picker-sheet__wheels--dual {
  grid-template-columns: 1fr 14px 1fr;
}

.ui-number-picker-sheet__wheels .ui-wheel:focus-visible {
  border-radius: var(--ui-radius-button);
  outline: 2px solid var(--ui-accent);
  outline-offset: -2px;
}

// One band spans all wheels, so the wheels hide their own
.ui-number-picker-sheet__wheels .ui-wheel__band {
  display: none;
}

.ui-number-picker-sheet__band,
.ui-number-picker-sheet__band-unit {
  position: absolute;
  top: calc(2 * 36px);
  height: 36px;
}

.ui-number-picker-sheet__band {
  right: 0;
  left: 0;
  border-radius: var(--ui-radius-button);
  background: color-mix(in srgb, var(--ui-slate-300) 12%, transparent);
  box-shadow: inset 0 0 0 1px var(--ui-line);
}

.ui-number-picker-sheet__band-unit {
  right: var(--ui-space-5);
  display: flex;
  align-items: center;
  color: var(--ui-text-muted);
  font-size: var(--ui-font-15);
  pointer-events: none;
}

.ui-number-picker-sheet__wheel--integer .ui-wheel__row {
  justify-content: flex-end;
}

.ui-number-picker-sheet__wheel--fraction .ui-wheel__row {
  justify-content: flex-start;
}

.ui-number-picker-sheet__separator {
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--ui-accent-text);
  font-size: var(--ui-font-20);
  font-weight: var(--ui-weight-medium);
}
</style>
