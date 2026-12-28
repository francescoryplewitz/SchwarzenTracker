<template>
  <ui-sheet
    :model-value="modelValue"
    :title="title"
    :close-label="closeLabel"
    :test-id="testId"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #header-actions>
      <ui-action-button
        pill
        :label="doneLabel"
        :data-test="`${testId}-done`"
        @click="finish"
      />
    </template>
    <div class="ui-date-range-sheet__values">
      <div
        class="ui-date-range-sheet__value"
        :class="{ 'ui-date-range-sheet__value--next': end !== null }"
        :data-test="`${testId}-from`"
      >
        <span class="ui-eyebrow">{{ fromLabel }}</span>
        <span class="ui-num">{{ formatDate(start) }}</span>
      </div>
      <div
        class="ui-date-range-sheet__value"
        :class="{ 'ui-date-range-sheet__value--next': end === null }"
        :data-test="`${testId}-to`"
      >
        <span class="ui-eyebrow">{{ toLabel }}</span>
        <span class="ui-num">{{ end === null ? '–' : formatDate(end) }}</span>
      </div>
    </div>
    <div class="ui-date-range-sheet__head">
      <ui-icon-button
        :label="previousLabel"
        :icon="icons.navigation.chevronLeft"
        :disable="month <= monthOf(min)"
        :data-test="`${testId}-previous`"
        @click="month = shiftMonth(month, -1)"
      />
      <span
        class="ui-date-range-sheet__month"
        aria-live="polite"
        :data-test="`${testId}-month`"
      >{{ monthLabel }}</span>
      <ui-icon-button
        :label="nextLabel"
        :icon="icons.navigation.chevronRight"
        :disable="month >= monthOf(max)"
        :data-test="`${testId}-next`"
        @click="month = shiftMonth(month, 1)"
      />
    </div>
    <div class="ui-date-range-sheet__grid">
      <span
        v-for="weekday in weekdays"
        :key="weekday"
        class="ui-date-range-sheet__weekday"
        aria-hidden="true"
      >{{ weekday }}</span>
      <button
        v-for="day in days"
        :key="day.date"
        type="button"
        class="ui-date-range-sheet__day ui-num"
        :class="day.classes"
        :style="day.style"
        :disabled="day.date < min || day.date > max"
        :aria-label="formatDate(day.date)"
        :aria-pressed="day.selected"
        :data-test="`${testId}-day-${day.date}`"
        @click="select(day.date)"
      >
        {{ day.number }}
      </button>
    </div>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, inject, ref, watch } from 'vue'
import { icons } from '../../constants/icons.js'
import { useUiFormat } from '../../composables/useUiFormat.js'
import { uiLocaleKey } from '../../plugin.js'
import UiActionButton from '../actions/uiActionButton.vue'
import UiIconButton from '../actions/uiIconButton.vue'
import UiSheet from '../surfaces/uiSheet.vue'

// Days are 'YYYY-MM-DD' without a time zone and sort as text; the arithmetic runs in UTC
const toIso = (year, month, day) => new Date(Date.UTC(year, month, day)).toISOString().slice(0, 10)
const monthOf = date => `${date.slice(0, 7)}-01`

const shiftMonth = (month, months) => {
  const date = new Date(month)
  return toIso(date.getUTCFullYear(), date.getUTCMonth() + months, 1)
}

export default defineComponent({
  name: 'UiDateRangeSheet',

  components: { UiActionButton, UiIconButton, UiSheet },

  props: {
    modelValue: { type: Boolean, default: false },
    // First and last day of the range, 'YYYY-MM-DD'
    from: { type: String, required: true },
    to: { type: String, required: true },
    // Days outside cannot be chosen
    min: { type: String, required: true },
    max: { type: String, required: true },
    // Days with a dot, e.g. days with a workout
    markedDates: { type: Array, default: () => [] },
    title: { type: String, required: true },
    fromLabel: { type: String, required: true },
    toLabel: { type: String, required: true },
    doneLabel: { type: String, required: true },
    closeLabel: { type: String, required: true },
    previousLabel: { type: String, required: true },
    nextLabel: { type: String, required: true },
    testId: { type: String, default: 'ui-date-range-sheet' }
  },

  emits: ['update:modelValue', 'select'],

  setup (props, { emit }) {
    const locale = inject(uiLocaleKey)
    const { formatDate } = useUiFormat()
    // Range in the calendar, only "done" hands it over; end is null between the first and the second tap
    const start = ref(props.from)
    const end = ref(props.to)
    const month = ref(monthOf(props.to))

    const format = options => new Intl.DateTimeFormat(locale.value, { timeZone: 'UTC', ...options })
    const monthLabel = computed(() => format({ month: 'long', year: 'numeric' }).format(new Date(month.value)))
    // 1 June 2026 is a Monday
    const weekdays = computed(() => Array.from({ length: 7 }, (_, index) => format({ weekday: 'short' }).format(new Date(Date.UTC(2026, 5, 1 + index)))))

    const days = computed(() => {
      const first = new Date(month.value)
      const last = end.value ?? start.value
      const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate()
      return Array.from({ length: count }, (_, index) => {
        const date = toIso(first.getUTCFullYear(), first.getUTCMonth(), index + 1)
        const selected = date >= start.value && date <= last
        return {
          date,
          number: index + 1,
          selected,
          // The first day moves to its weekday, the others follow
          style: index === 0 ? { gridColumnStart: (first.getUTCDay() + 6) % 7 + 1 } : undefined,
          classes: {
            'ui-date-range-sheet__day--selected': selected,
            'ui-date-range-sheet__day--start': date === start.value,
            'ui-date-range-sheet__day--end': date === last,
            'ui-date-range-sheet__day--marked': props.markedDates.includes(date)
          }
        }
      })
    })

    watch(() => props.modelValue, (open) => {
      if (open) {
        start.value = props.from
        end.value = props.to
        month.value = monthOf(props.to)
      }
    })

    // The first tap starts a new range, the second one closes it in either direction
    const select = (date) => {
      if (end.value !== null) {
        start.value = date
        end.value = null
        return
      }
      [start.value, end.value] = [start.value, date].sort()
    }

    const finish = () => {
      emit('select', { from: start.value, to: end.value ?? start.value })
      emit('update:modelValue', false)
    }

    return { icons, formatDate, monthOf, shiftMonth, start, end, month, monthLabel, weekdays, days, select, finish }
  }
})
</script>

<style lang="scss">
.ui-date-range-sheet__values {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--ui-space-small);
}

.ui-date-range-sheet__value {
  display: flex;
  flex-direction: column;
  padding: var(--ui-space-small) var(--ui-space-large);
  border-radius: var(--ui-radius);
  box-shadow: inset 0 0 0 1px var(--ui-line);
  font-size: var(--ui-font-text);
}

// The value that the next tap sets
.ui-date-range-sheet__value--next {
  box-shadow: inset 0 0 0 1px var(--ui-accent);
}

.ui-date-range-sheet__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin: var(--ui-space-large) 0 var(--ui-space-small);
}

.ui-date-range-sheet__month {
  font-size: var(--ui-font-text);
  font-weight: var(--ui-weight-medium);
}

// Always six weeks high, so the arrows stay in place from month to month
.ui-date-range-sheet__grid {
  display: grid;
  grid-template-columns: repeat(7, 1fr);
  grid-template-rows: auto repeat(6, var(--ui-touch-min));
  row-gap: calc(var(--ui-space-small) / 2);
  text-align: center;
}

.ui-date-range-sheet__weekday {
  color: var(--ui-text-muted);
  font-size: var(--ui-font-text);
}

.ui-date-range-sheet__day {
  position: relative;
  padding: 0;
  border: 0;
  background: transparent;
  color: var(--ui-text);
  font: var(--ui-weight-regular) var(--ui-font-text) var(--ui-font-family);
  cursor: pointer;

  &:disabled {
    color: var(--ui-text-muted);
    opacity: 0.4;
    cursor: default;
  }

  &:focus-visible {
    outline: 2px solid var(--ui-accent);
    outline-offset: -2px;
  }
}

.ui-date-range-sheet__day--selected {
  background: var(--ui-accent-soft);
}

.ui-date-range-sheet__day--start,
.ui-date-range-sheet__day--end {
  background: var(--ui-primary-bg);
  color: var(--ui-primary-on);
  font-weight: var(--ui-weight-medium);
}

.ui-date-range-sheet__day--start {
  border-top-left-radius: var(--ui-radius-round);
  border-bottom-left-radius: var(--ui-radius-round);
}

.ui-date-range-sheet__day--end {
  border-top-right-radius: var(--ui-radius-round);
  border-bottom-right-radius: var(--ui-radius-round);
}

.ui-date-range-sheet__day--marked::after {
  content: '';
  position: absolute;
  bottom: 5px;
  left: calc(50% - 2px);
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: var(--ui-accent);
}

.ui-date-range-sheet__day--start::after,
.ui-date-range-sheet__day--end::after {
  background: var(--ui-primary-on);
}
</style>
