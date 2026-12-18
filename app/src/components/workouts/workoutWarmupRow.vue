<template>
  <div
    class="workout-set-row workout-set-row--edit workout-set-row--warmup"
    :data-test="testId"
  >
    <span class="workout-set-row__number">
      <ui-icon :name="icons.tracker.rest" />
    </span>
    <span :data-test="`${testId}-label`">{{ label }}</span>
    <span
      class="workout-set-row__warmup-rest ui-num"
      :data-test="`${testId}-rest`"
    >{{ restText }}</span>
    <ui-check-button
      :checked="complete"
      :label="completeLabel"
      :test-id="`${testId}-toggle`"
      @toggle="$emit('toggle')"
    />
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { UiCheckButton, UiIcon, icons } from '@schwarzentracker/ui-kit'

// Warm-up of an exercise in the running workout (UI-02 V1): a row above set 1 in the rhythm of the set rows
// (classes of workoutSetRow.vue, which every exercise card renders) with the rest icon instead of a set number,
// the rest that follows the warm-up and the same check
export default defineComponent({
  name: 'WorkoutWarmupRow',

  components: { UiCheckButton, UiIcon },

  props: {
    label: { type: String, required: true },
    // "Pause 1:30"
    restText: { type: String, required: true },
    complete: { type: Boolean, required: true },
    completeLabel: { type: String, required: true },
    testId: { type: String, required: true }
  },

  emits: ['toggle'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.workout-set-row--warmup {
  grid-template-columns: 26px minmax(0, 1fr) auto var(--ui-touch-min);
}

.workout-set-row__warmup-rest {
  color: var(--ui-text-muted);
  white-space: nowrap;
}
</style>
