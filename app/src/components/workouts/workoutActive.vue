<template>
  <ui-duration-display
    :duration="formatDuration(workoutDurationMs(workout, now))"
    :paused="paused"
    :pause-label="t('workout.pause')"
    :resume-label="t('workout.resume')"
    test-id="workout-duration"
    @toggle="togglePause"
  />
  <template v-if="paused">
    <ui-notice-banner
      tone="warning"
      :title="t('workout.pausedTitle')"
      :description="t('workout.pausedDescription')"
      data-test="workout-paused"
    />
    <ui-inline-group class="ui-mt-large ui-mb-large">
      <ui-action-button
        tone="secondary"
        :icon="icons.status.negative"
        :label="t('workout.cancelShort')"
        data-test="workout-paused-abandon"
        @click="$emit('abandon')"
      />
      <ui-action-button
        :icon="icons.action.play"
        :label="t('workout.resumeShort')"
        data-test="workout-paused-resume"
        @click="togglePause"
      />
    </ui-inline-group>
  </template>
  <workout-set-legend
    class="ui-mb-large"
    sample="80"
    :unit="t('workout.kg')"
    :prefilled-label="t('workout.legendPrefilled')"
    :entered-label="t('workout.legendEntered')"
  />
  <workout-exercise-card
    v-for="group in groups"
    :key="group.exerciseId"
    class="ui-mb-large"
    :group="group"
    :entered="entered"
    :test-id="`workout-exercise-${group.exerciseId}`"
    @edit="openPicker"
    @toggle="toggleSet"
    @feedback="feedbackExercise = group.exercise"
    @notes="notesExercise = group.exercise"
  />
  <ui-action-button
    tone="negative"
    block
    :icon="icons.status.negative"
    :label="t('workout.abandon')"
    data-test="workout-abandon"
    @click="$emit('abandon')"
  />

  <ui-number-picker-sheet
    v-if="editing"
    :open="pickerOpen"
    :model-value="editing.set[editing.field] ?? 0"
    :title="t(`workout.picker.${editing.field}Title`, { number: editing.set.setNumber })"
    :unit-label="unitLabels[editing.field]"
    :hint="t('workout.picker.hint', { exercise: setExerciseName(t, editing.set), ...limits[editing.field], unit: unitLabels[editing.field] })"
    v-bind="limits[editing.field]"
    :done-label="t('workout.picker.done')"
    :close-label="t('workout.picker.close')"
    :direct-input-hint="t('workout.picker.directInput')"
    :integer-label="t('workout.picker.integer')"
    :fraction-label="t('workout.picker.fraction')"
    test-id="workout-picker"
    @update:open="pickerOpen = $event"
    @update:model-value="pickedValue = $event"
    @commit="savePicked"
  />
  <workout-feedback-sheet
    v-if="feedbackExercise"
    :model-value="feedbackExercise != null"
    :exercise="feedbackExercise"
    @update:model-value="feedbackExercise = null"
  />
  <exercise-notes-sheet
    v-if="notesExercise"
    :model-value="notesExercise != null"
    :exercise="notesExercise"
    @update:model-value="notesExercise = null"
  />
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiDurationDisplay, UiInlineGroup, UiNoticeBanner, UiNumberPickerSheet, icons
} from '@schwarzentracker/ui-kit'
import { clearRest, startRest } from '../../workouts/restTimer.js'
import { exerciseGroups, formatDuration, nextOpenSet, workoutDurationMs } from '../../workouts/workoutMetrics.js'
import { WORKOUT_SET_LIMITS, WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import { patchWorkoutSet, pauseWorkout, resumeWorkout } from '../../workouts/workoutStore.js'
import ExerciseNotesSheet from '../exercises/exerciseNotesSheet.vue'
import WorkoutExerciseCard from './workoutExerciseCard.vue'
import WorkoutFeedbackSheet from './workoutFeedbackSheet.vue'
import WorkoutSetLegend from './workoutSetLegend.vue'
import { setExerciseName } from './workoutFormat.js'

const tickMs = 1000

// Running or paused workout (UI-17 V1): duration with pause, exercises with their sets, feedback and notes.
// Weight and reps save on "Fertig" of the picker, the check saves completedAt (#13). The page owns finish, abandon,
// the badges and the rest timer; `rest` tells it to expand or collapse the rest timer.
export default defineComponent({
  name: 'WorkoutActive',

  components: {
    UiActionButton,
    UiDurationDisplay,
    UiInlineGroup,
    UiNoticeBanner,
    UiNumberPickerSheet,
    ExerciseNotesSheet,
    WorkoutExerciseCard,
    WorkoutFeedbackSheet,
    WorkoutSetLegend
  },

  props: {
    // getWorkout record, mutated through the store
    workout: { type: Object, required: true }
  },

  emits: ['abandon', 'rest'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const now = ref(Date.now())
    const ticker = setInterval(() => {
      now.value = Date.now()
    }, tickMs)
    onBeforeUnmount(() => clearInterval(ticker))

    // Values saved in this page session show as entered (see workoutExerciseCard)
    const entered = reactive(new Set())
    const editing = ref(null)
    const pickerOpen = ref(false)
    const pickedValue = ref(null)
    const feedbackExercise = ref(null)
    const notesExercise = ref(null)

    const paused = computed(() => props.workout.status === WORKOUT_STATUSES.paused)
    const groups = computed(() => exerciseGroups(props.workout.sets))
    const unitLabels = { weight: t('workout.kg'), reps: t('workout.repsUnit') }

    const togglePause = async () => {
      if (paused.value) {
        await resumeWorkout(props.workout)
        return
      }
      // A pause ends a running rest (#31)
      await pauseWorkout(props.workout)
      await clearRest()
    }

    const openPicker = (set, field) => {
      editing.value = { set, field }
      pickedValue.value = set[field] ?? 0
      pickerOpen.value = true
    }

    // "Fertig" confirms the shown value, so it counts as entered also when it stays the prefilled one
    const savePicked = async () => {
      const { set, field } = editing.value
      entered.add(`${set.id}-${field}`)
      if (pickedValue.value !== set[field]) {
        await patchWorkoutSet(set, { [field]: pickedValue.value })
      }
    }

    // The rest starts after every set but the last open one of the workout (#11), not while the workout is paused
    const startRestAfter = async (set) => {
      const next = nextOpenSet(props.workout.sets)
      if (next == null || paused.value) {
        return
      }
      await startRest({
        workoutId: props.workout.id,
        setId: set.id,
        seconds: set.restSeconds,
        title: t('restTimer.notificationTitle'),
        body: t('restTimer.notificationBody', { number: next.setNumber, exercise: setExerciseName(t, next) })
      })
    }

    // After the last set of an exercise the feedback sheet opens (#16), the rest keeps running as pill
    const toggleSet = async (set) => {
      if (set.completedAt != null) {
        await patchWorkoutSet(set, { completedAt: null })
        return
      }
      await patchWorkoutSet(set, { completedAt: new Date().toISOString() })
      await startRestAfter(set)
      const group = groups.value.find(item => item.exerciseId === set.exerciseId)
      const exerciseDone = group.sets.every(item => item.completedAt != null)
      if (exerciseDone && group.exercise != null) {
        feedbackExercise.value = group.exercise
      }
      emit('rest', !exerciseDone)
    }

    return {
      t,
      icons,
      now,
      entered,
      editing,
      pickerOpen,
      pickedValue,
      feedbackExercise,
      notesExercise,
      paused,
      groups,
      unitLabels,
      limits: WORKOUT_SET_LIMITS,
      togglePause,
      openPicker,
      savePicked,
      toggleSet,
      formatDuration,
      workoutDurationMs,
      setExerciseName
    }
  }
})
</script>
