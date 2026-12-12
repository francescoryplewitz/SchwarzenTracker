<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('workout.rest.title')"
    :subtitle="t('workout.rest.subtitle', { exercise: exerciseName(restSet), number: restSet.setNumber })"
    :close-label="t('workout.rest.minimize')"
    test-id="workout-rest"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <template #header-actions>
      <ui-icon-button
        :label="t('workout.rest.minimize')"
        :icon="icons.form.dropdown"
        data-test="workout-rest-minimize"
        @click="$emit('update:modelValue', false)"
      />
    </template>
    <ui-rest-timer
      :remaining-seconds="remainingSeconds"
      :total-seconds="restState.totalSeconds"
      :running="running"
      :label="t('workout.rest.label')"
      :total-label="t('workout.rest.total')"
      :minus-label="t('workout.rest.minus')"
      :plus-label="t('workout.rest.plus')"
      :skip-label="t('workout.rest.skip')"
      :pause-label="t('workout.rest.pause')"
      :resume-label="t('workout.rest.resume')"
      @pause="pauseRest"
      @resume="resumeRest"
      @adjust="adjustRest"
      @skip="skipRest"
    />
    <ui-list-group
      v-if="nextSet"
      class="q-mt-md"
      :caption="t('workout.rest.next')"
    >
      <ui-list-row
        :label="t('workout.rest.nextSet', { number: nextSet.setNumber, exercise: exerciseName(nextSet) })"
        :description="`${t('workout.target')} ${targetText(t, format, nextSet)}`"
        :icon="icons.action.skip"
        :clickable="false"
        test-id="workout-rest-next"
      />
    </ui-list-group>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiIconButton, UiListGroup, UiListRow, UiRestTimer, UiSheet, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { adjustRest, pauseRest, remainingSeconds, restState, resumeRest, running, skipRest } from '../../workouts/restTimer.js'
import { nextOpenSet } from '../../workouts/workoutMetrics.js'
import { setExerciseName, targetText } from './workoutFormat.js'

// Running rest of the workout (#11): ring with −15/+15 s, pause and skip, the next open set; closing minimizes it
export default defineComponent({
  name: 'WorkoutRestSheet',

  components: { UiIconButton, UiListGroup, UiListRow, UiRestTimer, UiSheet },

  props: {
    modelValue: { type: Boolean, required: true },
    // Rendered only while the rest of this workout runs
    workout: { type: Object, required: true }
  },

  emits: ['update:modelValue'],

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()

    const restSet = computed(() => props.workout.sets.find(set => set.id === restState.value.setId))
    const nextSet = computed(() => nextOpenSet(props.workout.sets))
    const exerciseName = set => setExerciseName(t, set)

    return {
      t, icons, format, restState, remainingSeconds, running, restSet, nextSet, exerciseName, targetText,
      adjustRest, pauseRest, resumeRest, skipRest
    }
  }
})
</script>
