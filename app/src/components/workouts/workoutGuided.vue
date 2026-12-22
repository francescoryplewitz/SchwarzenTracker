<template>
  <div
    data-test="workout-guided"
    @touchstart.passive="startSwipe"
    @touchend="endSwipe"
  >
    <div class="workout-guided__progress">
      <span
        v-if="step"
        data-test="workout-guided-exercise"
      >{{ t('workout.guided.exercise', { number: groups.indexOf(step.group) + 1, total: groups.length }) }}</span>
      <span
        class="workout-guided__progress-sets ui-num"
        data-test="workout-guided-sets"
      >{{ t('workout.guided.sets', { done: progress.done }, progress.total) }}</span>
    </div>
    <ui-progress-bar
      class="ui-mt-small ui-mb-large"
      :value="progress.done"
      :max="progress.total"
      :label="t('workout.guided.progress')"
      test-id="workout-guided-progress"
    />
    <workout-step
      v-if="step"
      :step="step"
      :steps="steps"
      :entered="entered"
      :editable="editable"
      :can-later="canLater"
      :side="side"
      @edit="(set, field, side) => $emit('edit', set, field, side)"
      @activate="$emit('activate', $event)"
      @toggle-side="$emit('toggle-side', $event)"
      @switch-mode="$emit('switch-mode')"
      @details="$emit('details')"
      @notes="$emit('notes')"
      @later="$emit('later')"
      @add-set="$emit('add-set')"
      @remove-set="$emit('remove-set')"
    />
    <ui-card
      v-else
      :title="t('workout.guided.doneTitle')"
      test-id="workout-done"
    >
      <template #meta>
        {{ t('workout.guided.doneDescription') }}
      </template>
    </ui-card>
  </div>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard, UiProgressBar, useSwipe } from '@schwarzentracker/ui-kit'
import { canStepBack, setProgress } from '../../workouts/workoutMetrics.js'
import WorkoutStep from './workoutStep.vue'

// Guided view of the running workout (UI-04 V1): progress of the workout and the one current step flat on the page.
// Back, the main action and forward sit in the timer bar of the page (UI-05 V1, workoutTimerBar.vue); swiping left
// goes forward and swiping right back, like the buttons there. Without a step every set is done: the card says so
// (#20). State and actions live in workoutActive.vue.
export default defineComponent({
  name: 'WorkoutGuided',

  components: { UiCard, UiProgressBar, WorkoutStep },

  props: {
    // exerciseGroups and workoutSteps of the workout
    groups: { type: Array, required: true },
    steps: { type: Array, required: true },
    // Current step, null when every set is done
    step: { type: Object, default: null },
    // Set of "<setId>-<field>" saved in this page session (isPrefilled)
    entered: { type: Set, required: true },
    // Sets can be added and removed (useWorkoutStructure)
    editable: { type: Boolean, required: true },
    // Another exercise still has open sets
    canLater: { type: Boolean, required: true },
    // Side the main action checks or unchecks, null without sides
    side: { type: String, default: null }
  },

  emits: ['edit', 'activate', 'toggle-side', 'switch-mode', 'back', 'forward', 'details', 'notes', 'later', 'add-set', 'remove-set'],

  setup (props, { emit }) {
    const { t } = useI18n()

    const progress = computed(() => setProgress(props.groups.flatMap(group => group.sets)))

    // Back from the first step and forward from the end have no target
    const { startSwipe, endSwipe } = useSwipe({
      onLeft: () => props.step && emit('forward'),
      onRight: () => canStepBack(props.steps, props.step) && emit('back')
    })

    return { t, progress, startSwipe, endSwipe }
  }
})
</script>

<style lang="scss">
.workout-guided__progress {
  display: flex;
  justify-content: space-between;
  gap: var(--ui-space-small);
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.workout-guided__progress-sets {
  margin-left: auto;
  color: var(--ui-text-muted);
}
</style>
