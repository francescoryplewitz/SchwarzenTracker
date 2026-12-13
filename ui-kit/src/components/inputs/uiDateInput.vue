<template>
  <ui-field-frame
    class="ui-date-input"
    :label="label"
    :input-id="inputId"
    :error-message="shownError"
    :test-id="testId"
  >
    <template #default="{ aria }">
      <q-input
        v-bind="aria"
        :for="inputId"
        :model-value="displayValue"
        borderless
        hide-bottom-space
        readonly
        input-class="ui-num"
        :placeholder="placeholder"
        :disable="disable"
        :loading="pending"
        :data-test="testId"
        @click="openPicker"
        @keydown.enter="openPicker"
      >
        <template #append>
          <q-icon :name="icons.form.date" />
        </template>
      </q-input>

      <ui-sheet
        v-model="pickerOpen"
        :title="pickerTitle"
        :close-label="closeLabel"
        :test-id="`${testId}-picker`"
      >
        <q-date
          v-model="draft"
          class="ui-date-input__calendar"
          mask="YYYY-MM-DD"
          minimal
          flat
          :locale="calendarLocale"
          :first-day-of-week="1"
        />
        <template #footer>
          <ui-action-button
            block
            :label="doneLabel"
            :data-test="`${testId}-done`"
            @click="confirmDate"
          />
        </template>
      </ui-sheet>
    </template>
  </ui-field-frame>
</template>

<script>
import { computed, defineComponent, inject, ref, useId } from 'vue'
import { icons } from '../../constants/icons.js'
import { useUiFormat } from '../../composables/useUiFormat.js'
import { uiLocaleKey } from '../../plugin.js'
import { validate } from '../../validation.js'
import UiFieldFrame from './uiFieldFrame.vue'
import UiActionButton from '../actions/uiActionButton.vue'
import UiSheet from '../surfaces/uiSheet.vue'

// Day and month names for q-date in the kit locale; 2023-01-01 is a Sunday
const weekDates = Array.from({ length: 7 }, (_, index) => new Date(Date.UTC(2023, 0, 1 + index)))
const monthDates = Array.from({ length: 12 }, (_, index) => new Date(Date.UTC(2023, index, 1)))

const namesFor = (locale, options, dates) => dates.map(date =>
  new Intl.DateTimeFormat(locale, { ...options, timeZone: 'UTC' }).format(date))

const calendarLocaleFor = locale => ({
  days: namesFor(locale, { weekday: 'long' }, weekDates),
  daysShort: namesFor(locale, { weekday: 'short' }, weekDates),
  months: namesFor(locale, { month: 'long' }, monthDates),
  monthsShort: namesFor(locale, { month: 'short' }, monthDates)
})

export default defineComponent({
  name: 'UiDateInput',

  components: { UiActionButton, UiFieldFrame, UiSheet },

  props: {
    modelValue: { type: String, default: null },
    label: { type: String, required: true },
    pickerTitle: { type: String, required: true },
    doneLabel: { type: String, required: true },
    closeLabel: { type: String, required: true },
    placeholder: { type: String, default: '' },
    rules: { type: Array, default: () => [] },
    errorMessage: { type: String, default: '' },
    pending: { type: Boolean, default: false },
    disable: { type: Boolean, default: false },
    testId: { type: String, default: 'ui-date-input' }
  },

  emits: ['update:modelValue', 'commit'],

  setup (props, { emit }) {
    const locale = inject(uiLocaleKey)
    const { formatDate } = useUiFormat()
    const inputId = useId()
    const pickerOpen = ref(false)
    const draft = ref(null)
    const ruleMessage = ref('')
    const shownError = computed(() => props.errorMessage || ruleMessage.value)
    const displayValue = computed(() => props.modelValue === null ? '' : formatDate(props.modelValue))
    const calendarLocale = computed(() => calendarLocaleFor(locale.value))

    const openPicker = () => {
      draft.value = props.modelValue
      pickerOpen.value = true
    }

    const confirmDate = () => {
      const result = validate(draft.value, props.rules)
      ruleMessage.value = result === true ? '' : result
      pickerOpen.value = false
      if (result !== true || draft.value === props.modelValue) {
        return
      }
      emit('update:modelValue', draft.value)
      emit('commit')
    }

    return { icons, inputId, pickerOpen, draft, shownError, displayValue, calendarLocale, openPicker, confirmDate }
  }
})
</script>

<style lang="scss">
.ui-date-input .q-field__native {
  font-weight: var(--ui-weight-medium);
  cursor: pointer;
}

.q-date.ui-date-input__calendar {
  width: 100%;
  background: transparent;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
}
</style>
