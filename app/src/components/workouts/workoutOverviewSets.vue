<template>
  <div
    class="workout-overview-sets"
    :data-test="`workout-sets-${group.exerciseId}`"
  >
    <div
      v-if="commonTarget"
      class="workout-overview-sets__target"
      :data-test="`workout-sets-${group.exerciseId}-target`"
    >
      {{ t('workout.guided.target', { target: commonTarget }) }}
    </div>
    <workout-warmup-row
      v-if="warmup"
      :label="t('workout.warmup.label')"
      :rest-text="t('workout.warmup.rest', { time: format.formatDuration(group.workoutExercise.warmupRestSeconds) })"
      :complete="group.workoutExercise.warmupCompletedAt != null"
      :complete-label="t('workout.warmup.complete')"
      :test-id="`workout-exercise-${group.exerciseId}-warmup`"
      @toggle="$emit('warmup')"
    />
    <workout-set-row
      v-for="{ set, values } in rows"
      :key="`${set.id}-${values.side}`"
      :label="values.side === 'right' ? undefined : t('workout.overview.set', { number: set.setNumber })"
      :side="values.side && t(`workout.sides.${values.side}Short`)"
      :target-text="commonTarget || values.side === 'right' ? undefined : targetLine(t, format, set)"
      :weight-text="weightText(format, values)"
      :weight-unit="t('workout.kg')"
      :reps-text="repsText(values)"
      :reps-unit="t('workout.repsUnit')"
      :weight-prefilled="isPrefilled(entered, set, values, 'weight')"
      :reps-prefilled="isPrefilled(entered, set, values, 'reps')"
      :complete="values.completedAt != null"
      :weight-label="withSide(t, t('workout.weight'), values.side)"
      :reps-label="withSide(t, t('workout.reps'), values.side)"
      :complete-label="withSide(t, t('workout.complete'), values.side)"
      :test-id="values.side ? `workout-set-${set.id}-${values.side}` : `workout-set-${set.id}`"
      @edit-weight="$emit('edit', set, 'weight', values.side)"
      @edit-reps="$emit('edit', set, 'reps', values.side)"
      @toggle="$emit('toggle', set, values.side)"
    />
    <div class="workout-overview-sets__footer ui-mt-small">
      <ui-action-button
        v-if="canAddSet"
        tone="secondary"
        plain
        :icon="icons.action.add"
        :label="t('workout.actions.addSet')"
        :data-test="`workout-exercise-${group.exerciseId}-add-set`"
        @click="$emit('add-set')"
      />
      <ui-action-button
        class="workout-overview-sets__continue"
        plain
        :icon="icons.action.play"
        :label="t('workout.actions.continue')"
        :data-test="`workout-exercise-${group.exerciseId}-continue`"
        @click="$emit('continue')"
      />
    </div>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { sidesOf } from '../../workouts/workoutMetrics.js'
import { isPrefilled, repsText, targetLine, weightText, withSide } from './workoutFormat.js'
import WorkoutSetRow from './workoutSetRow.vue'
import WorkoutWarmupRow from './workoutWarmupRow.vue'

// Expanded exercise of the overview (UI-06 V1): the target of its sets once, the warm-up row above set 1 (while the warm-up is a step: no set of
// the exercise is started or the warm-up is done; it does not count into the progress), the set rows with values
// and check (a unilateral set has one row per side), then behind a hairline "Satz hinzufügen" (while the workout is editable and the exercise has room for
// a set) and "Hier weitermachen" as text buttons
export default defineComponent({
  name: 'WorkoutOverviewSets',

  components: { UiActionButton, WorkoutSetRow, WorkoutWarmupRow },

  props: {
    // { exerciseId, exercise (null when not stored), sets, workoutExercise } of exerciseGroups
    group: { type: Object, required: true },
    // The warm-up row shows
    warmup: { type: Boolean, required: true },
    // Set of "<setId>-<field>" saved in this page session (isPrefilled)
    entered: { type: Set, required: true },
    // "Satz hinzufügen" is offered
    canAddSet: { type: Boolean, required: true }
  },

  emits: ['edit', 'toggle', 'warmup', 'add-set', 'continue'],

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()

    const rows = computed(() => props.group.sets.flatMap(set => sidesOf(set).map(values => ({ set, values }))))

    // The target stands once above the sets while all sets share it, else below the label of each set; "je Seite" only
    // while no set is bilateral
    const commonTarget = computed(() => {
      const perSide = props.group.sets.every(set => set.unilateral)
      const targets = props.group.sets.map(set => targetLine(t, format, set, perSide))
      return targets.every(target => target === targets[0]) ? targets[0] : null
    })

    return { t, icons, format, rows, commonTarget, isPrefilled, repsText, targetLine, weightText, withSide }
  }
})
</script>

<style lang="scss">
// The list gives the expanded area no padding
.workout-overview-sets {
  padding: 0 var(--ui-space-large) var(--ui-space-small);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.workout-overview-sets__target {
  color: var(--ui-text-muted);
}

.workout-overview-sets__footer {
  display: flex;
  align-items: center;
  border-top: 1px solid var(--ui-line);
}

.workout-overview-sets__continue {
  margin-left: auto;
}
</style>
