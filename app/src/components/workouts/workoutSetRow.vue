<template>
  <div
    v-if="readonly"
    class="workout-set-row workout-set-row--readonly"
    :class="{ 'workout-set-row--missed': missed, 'workout-set-row--record': record }"
    :data-test="testId"
  >
    <span
      class="workout-set-row__index ui-num"
      :data-test="`${testId}-number`"
    >{{ number }}.</span>
    <span
      class="workout-set-row__main ui-num"
      :data-test="`${testId}-main`"
    >{{ weightText }} {{ weightUnit }} × {{ repsText }}</span>
    <span
      v-if="missed || record"
      class="workout-set-row__end"
      :data-test="`${testId}-end`"
    >
      <ui-icon
        v-if="!missed"
        :name="icons.tracker.record"
      />{{ missed ? missedLabel : recordLabel }}
    </span>
  </div>
  <div
    v-else
    class="workout-set-row workout-set-row--edit"
    :class="{ 'workout-set-row--missed': missed }"
    :data-test="testId"
  >
    <span
      class="workout-set-row__number ui-num"
      :data-test="`${testId}-number`"
    >{{ number }}</span>
    <span
      class="workout-set-row__target"
      :data-test="`${testId}-target`"
    >
      <template v-if="targetText">
        <span class="workout-set-row__target-label">{{ targetLabel }}</span>{{ targetText }}
      </template>
    </span>
    <ui-value-button
      :value="weightText"
      :unit="weightUnit"
      :label="weightLabel"
      :prefilled="weightPrefilled"
      :test-id="`${testId}-weight`"
      @click="$emit('edit-weight')"
    />
    <span
      class="workout-set-row__times"
      aria-hidden="true"
    >×</span>
    <ui-value-button
      :value="repsText"
      :unit="repsUnit"
      :label="repsLabel"
      :prefilled="repsPrefilled"
      :test-id="`${testId}-reps`"
      @click="$emit('edit-reps')"
    />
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
import { UiCheckButton, UiIcon, UiValueButton, icons } from '@schwarzentracker/ui-kit'

// One set of an exercise: in the running workout number, target, weight and reps (kit value buttons) and the kit check;
// readonly as summary line "1. 80 kg × 8" with record or missed note
export default defineComponent({
  name: 'WorkoutSetRow',

  components: { UiCheckButton, UiIcon, UiValueButton },

  props: {
    number: { type: Number, required: true },
    weightText: { type: String, required: true },
    weightUnit: { type: String, required: true },
    repsText: { type: String, required: true },
    repsUnit: { type: String, required: true },
    weightPrefilled: { type: Boolean, default: false },
    repsPrefilled: { type: Boolean, default: false },
    complete: { type: Boolean, default: false },
    targetLabel: { type: String, default: undefined },
    targetText: { type: String, default: undefined },
    weightLabel: { type: String, default: undefined },
    repsLabel: { type: String, default: undefined },
    completeLabel: { type: String, default: undefined },
    readonly: { type: Boolean, default: false },
    missed: { type: Boolean, default: false },
    missedLabel: { type: String, default: undefined },
    record: { type: Boolean, default: false },
    recordLabel: { type: String, default: undefined },
    testId: { type: String, required: true }
  },

  emits: ['edit-weight', 'edit-reps', 'toggle'],

  setup () {
    return { icons }
  }
})
</script>

<style lang="scss">
.workout-set-row {
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.workout-set-row--edit {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr) 84px 12px 76px var(--ui-touch-min);
  align-items: center;
  gap: var(--ui-space-small);
  min-height: var(--ui-row-height);
}

.workout-set-row--edit + .workout-set-row--edit {
  border-top: 1px solid var(--ui-line);
}

.workout-set-row__number {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: color-mix(in srgb, var(--ui-text-muted) 14%, transparent);
}

.workout-set-row--missed .workout-set-row__number {
  background: var(--ui-warning-soft);
  color: var(--ui-warning);
}

.workout-set-row__target {
  min-width: 0;
  overflow: hidden;
  color: var(--ui-text-muted);
  line-height: 1.25;
}

.workout-set-row__target-label {
  display: block;
}

.workout-set-row__times,
.workout-set-row__index,
.workout-set-row__end {
  color: var(--ui-text-muted);
}

.workout-set-row__times {
  text-align: center;
}

.workout-set-row--readonly {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  align-items: center;
  min-height: 32px;
}

.workout-set-row__end {
  display: inline-flex;
  align-items: center;
  gap: var(--ui-space-small);
}

.workout-set-row--readonly.workout-set-row--missed .workout-set-row__main {
  color: var(--ui-text-muted);
  text-decoration: line-through;
}

// New record: positive green like every gain
.workout-set-row--record:not(.workout-set-row--missed) {
  .workout-set-row__main,
  .workout-set-row__end {
    color: var(--ui-positive);
  }
}
</style>
