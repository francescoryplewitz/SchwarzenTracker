<template>
  <div
    class="workout-set-row workout-set-row--edit"
    :class="{ 'workout-set-row--first-side': side && label }"
    :data-test="testId"
  >
    <span class="workout-set-row__label">
      <span class="workout-set-row__name">
        <span
          v-if="label"
          :data-test="`${testId}-number`"
        >{{ label }}</span>
        <span
          v-if="side"
          class="workout-set-row__side"
          :data-test="`${testId}-side`"
        >{{ side }}</span>
      </span>
      <span
        v-if="targetText"
        class="workout-set-row__target"
        :data-test="`${testId}-target`"
      >{{ targetText }}</span>
    </span>
    <ui-value-button
      plain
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
      plain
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
import { UiCheckButton, UiValueButton } from '@schwarzentracker/ui-kit'

// One set of an exercise in the running workout: its label ("Satz 1"; below it the target while the sets of the
// exercise differ in it), weight and reps as kit value buttons without frame and the kit check; one side
// of a unilateral set is such a row with "L" or "R", the label only on the first side
export default defineComponent({
  name: 'WorkoutSetRow',

  components: { UiCheckButton, UiValueButton },

  props: {
    weightText: { type: String, required: true },
    weightUnit: { type: String, required: true },
    repsText: { type: String, required: true },
    repsUnit: { type: String, required: true },
    weightPrefilled: { type: Boolean, required: true },
    repsPrefilled: { type: Boolean, required: true },
    complete: { type: Boolean, required: true },
    // "Satz 1"
    label: { type: String, default: undefined },
    // "L" or "R"; without label it is the second side of the set above
    side: { type: String, default: undefined },
    targetText: { type: String, default: undefined },
    weightLabel: { type: String, required: true },
    repsLabel: { type: String, required: true },
    completeLabel: { type: String, required: true },
    testId: { type: String, required: true }
  },

  emits: ['edit-weight', 'edit-reps', 'toggle']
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
  grid-template-columns: minmax(0, 1fr) 84px 12px 76px var(--ui-touch-min);
  align-items: center;
  gap: var(--ui-space-small);
  min-height: var(--ui-row-height);
}

.workout-set-row__label {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.workout-set-row__name {
  display: flex;
}

// L and R below each other, next to the values
.workout-set-row__side {
  margin-left: auto;
}

.workout-set-row__target,
.workout-set-row__side {
  color: var(--ui-text-muted);
}

// Hairline above both sides of a set
.workout-set-row--first-side {
  border-top: 1px solid var(--ui-line);
}

// Icon of the warm-up row
.workout-set-row__number {
  display: grid;
  place-items: center;
  width: 26px;
  color: var(--ui-text-muted);
  font-size: 20px;
}

.workout-set-row__times {
  color: var(--ui-text-muted);
  text-align: center;
}
</style>
