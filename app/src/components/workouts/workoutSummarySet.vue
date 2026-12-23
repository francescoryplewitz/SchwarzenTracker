<template>
  <div
    class="workout-summary-set"
    :class="{ 'workout-summary-set--missed': missed, 'workout-summary-set--record': record }"
    :data-test="testId"
  >
    <span
      class="workout-summary-set__muted ui-num"
      :data-test="`${testId}-number`"
    >{{ number }}.</span>
    <span
      class="workout-summary-set__main ui-num"
      :data-test="`${testId}-main`"
    >{{ valueText }}</span>
    <span
      v-if="missed || record"
      class="workout-summary-set__muted workout-summary-set__end"
      :data-test="`${testId}-end`"
    >
      <ui-icon
        v-if="!missed"
        :name="icons.tracker.record"
      />{{ missed ? missedLabel : recordLabel }}
    </span>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { UiIcon, icons } from '@schwarzentracker/ui-kit'

// One set of a finished workout as summary line "1. 80 kg × 8" or "1. L 16 kg × 8 · R 16 kg × 6" with record or missed note
export default defineComponent({
  name: 'WorkoutSummarySet',

  components: { UiIcon },

  props: {
    number: { type: Number, required: true },
    // Values of the whole set (setText)
    valueText: { type: String, required: true },
    missed: { type: Boolean, required: true },
    missedLabel: { type: String, required: true },
    record: { type: Boolean, required: true },
    recordLabel: { type: String, required: true },
    testId: { type: String, required: true }
  },

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.workout-summary-set {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  align-items: center;
  min-height: 32px;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.workout-summary-set__muted {
  color: var(--ui-text-muted);
}

.workout-summary-set__end {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
}

.workout-summary-set--missed .workout-summary-set__main {
  color: var(--ui-text-muted);
  text-decoration: line-through;
}

// New record: positive green like every gain
.workout-summary-set--record:not(.workout-summary-set--missed) {
  .workout-summary-set__main,
  .workout-summary-set__end {
    color: var(--ui-positive);
  }
}
</style>
