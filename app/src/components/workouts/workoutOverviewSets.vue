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
      v-for="set in group.sets"
      :key="set.id"
      :number="set.setNumber"
      :label="t('workout.overview.set', { number: set.setNumber })"
      :target-text="commonTarget ? undefined : targetLine(t, format, set)"
      :weight-text="weightText(format, set)"
      :weight-unit="t('workout.kg')"
      :reps-text="repsText(set)"
      :reps-unit="t('workout.repsUnit')"
      :weight-prefilled="isPrefilled(entered, set, 'weight')"
      :reps-prefilled="isPrefilled(entered, set, 'reps')"
      :complete="set.completedAt != null"
      :weight-label="t('workout.weight')"
      :reps-label="t('workout.reps')"
      :complete-label="t('workout.complete')"
      :test-id="`workout-set-${set.id}`"
      @edit-weight="$emit('edit', set, 'weight')"
      @edit-reps="$emit('edit', set, 'reps')"
      @toggle="$emit('toggle', set)"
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
import { isPrefilled, repsText, targetLine, weightText } from './workoutFormat.js'
import WorkoutSetRow from './workoutSetRow.vue'
import WorkoutWarmupRow from './workoutWarmupRow.vue'

// Expanded exercise of the overview (UI-06 V1): the target of its sets once, the warm-up row above set 1 (while the warm-up is a step: no set of
// the exercise is completed or the warm-up is done; it does not count into the progress), the set rows with values
// and check, then behind a hairline "Satz hinzufügen" (while the workout is editable and the exercise has room for
// a set) and "Hier weitermachen" as text buttons
export default defineComponent({
  name: 'WorkoutOverviewSets',

  components: { UiActionButton, WorkoutSetRow, WorkoutWarmupRow },

  props: {
    // { exerciseId, exercise (null when not stored), sets, workoutExercise } of exerciseGroups
    group: { type: Object, required: true },
    // The warm-up row shows
    warmup: { type: Boolean, required: true },
    // Set of "<setId>-weight" / "<setId>-reps" saved in this page session
    entered: { type: Set, required: true },
    // "Satz hinzufügen" is offered
    canAddSet: { type: Boolean, required: true }
  },

  emits: ['edit', 'toggle', 'warmup', 'add-set', 'continue'],

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()

    // The target stands once above the sets while all sets share it, else below the label of each set
    const commonTarget = computed(() => {
      const targets = props.group.sets.map(set => targetLine(t, format, set))
      return targets.every(target => target === targets[0]) ? targets[0] : null
    })

    return { t, icons, format, commonTarget, isPrefilled, repsText, targetLine, weightText }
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
