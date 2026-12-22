<template>
  <div
    class="workout-step-sides"
    data-test="workout-step-sides"
  >
    <div
      v-for="values in sidesOf(set)"
      :key="values.side"
      class="workout-step-sides__row"
      :class="{ 'workout-step-sides__row--active': isActive(values) }"
      :data-test="`workout-step-${values.side}`"
    >
      <span
        v-if="values.completedAt"
        class="workout-step-sides__name"
      >{{ t(`workout.sides.${values.side}`) }}</span>
      <button
        v-else
        type="button"
        class="workout-step-sides__name workout-step-sides__choice"
        :aria-pressed="isActive(values)"
        :data-test="`workout-step-${values.side}-choose`"
        @click="$emit('activate', values.side)"
      >
        {{ t(`workout.sides.${values.side}`) }}
      </button>
      <ui-value-button
        class="workout-step-sides__value"
        size="large"
        plain
        compact
        :value="weightText(format, values)"
        :unit="t('workout.kg')"
        :label="withSide(t, t('workout.weight'), values.side)"
        :prefilled="isPrefilled(entered, set, values, 'weight')"
        :test-id="`workout-step-${values.side}-weight`"
        @click="$emit('edit', 'weight', values.side)"
      />
      <span
        class="workout-step__muted"
        aria-hidden="true"
      >×</span>
      <ui-value-button
        class="workout-step-sides__value"
        size="large"
        plain
        compact
        :value="repsText(values)"
        :unit="t('workout.repsUnit')"
        :label="withSide(t, t('workout.reps'), values.side)"
        :prefilled="isPrefilled(entered, set, values, 'reps')"
        :test-id="`workout-step-${values.side}-reps`"
        @click="$emit('edit', 'reps', values.side)"
      />
      <ui-check-button
        v-if="values.completedAt"
        checked
        :label="withSide(t, t('workout.guided.uncheck'), values.side)"
        :test-id="`workout-step-${values.side}-uncheck`"
        @toggle="$emit('toggle', values.side)"
      />
    </div>
  </div>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCheckButton, UiValueButton, useUiFormat } from '@schwarzentracker/ui-kit'
import { sidesOf } from '../../workouts/workoutMetrics.js'
import { isPrefilled, repsText, weightText, withSide } from './workoutFormat.js'

// Both sides of a unilateral set in the guided step (UI-01 V1): one row per side with weight and reps. The active side
// has a mint edge, the main action of the timer bar checks it; tapping the other open side makes it the active one
// (its values open the picker without changing the active side). A done side shows its check, a tap removes it.
export default defineComponent({
  name: 'WorkoutStepSides',

  components: { UiCheckButton, UiValueButton },

  props: {
    // Unilateral set of the workout
    set: { type: Object, required: true },
    // Side the main action works on (workoutActionSide.js)
    side: { type: String, required: true },
    // Set of "<setId>-<field>" saved in this page session (isPrefilled)
    entered: { type: Set, required: true }
  },

  emits: ['edit', 'activate', 'toggle'],

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()

    // On a completed set no side is active
    const isActive = ({ side, completedAt }) => completedAt == null && side === props.side

    return { t, format, isActive, isPrefilled, repsText, sidesOf, weightText, withSide }
  }
})
</script>

<style lang="scss">
// The last column keeps the room of the check, so the values do not move
.workout-step-sides__row {
  position: relative;
  display: grid;
  grid-template-columns: 48px minmax(0, 1fr) auto minmax(0, 1fr) var(--ui-touch-min);
  align-items: center;
  gap: var(--ui-space-small);
  padding: var(--ui-space-small);
  border: 1px solid transparent;
  border-radius: var(--ui-radius-large);
}

.workout-step-sides__row--active {
  border-color: var(--ui-accent);
  background: var(--ui-accent-soft);
}

.workout-step-sides__value {
  position: relative;
}

.workout-step-sides__name {
  padding: 0;
  border: 0;
  background: none;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  text-align: left;
}

.workout-step-sides__choice {
  cursor: pointer;

  // The whole row chooses the side, the values lie above (workout-step-sides__value)
  &::before {
    content: '';
    position: absolute;
    inset: 0;
    border-radius: var(--ui-radius-large);
  }
}

.workout-step-sides__row:not(.workout-step-sides__row--active) .workout-step-sides__choice {
  color: var(--ui-text-muted);
}
</style>
