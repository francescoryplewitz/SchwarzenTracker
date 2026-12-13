<template>
  <ui-duration-display
    :duration="formatDuration(workoutDurationMs(workout, now))"
    :subtitle="t('workout.progress', setProgress(workout.sets))"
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
    <div class="row q-gutter-sm q-my-md">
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
    </div>
  </template>
  <ui-set-legend
    class="q-mb-md"
    sample="80"
    :prefilled-label="t('workout.legendPrefilled')"
    :entered-label="t('workout.legendEntered')"
  />
  <workout-exercise-card
    v-for="group in groups"
    :key="group.exerciseId"
    class="q-mb-md"
    :group="group"
    :entered="entered"
    :test-id="`workout-exercise-${group.exerciseId}`"
    @edit="openPicker"
    @toggle="toggleSet"
    @feedback="feedbackExercise = group.exercise"
    @notes="notesExercise = group.exercise"
  />
  <ui-list-group>
    <ui-list-row
      :label="t('workout.abandon')"
      :icon="icons.status.negative"
      tone="negative"
      test-id="workout-abandon"
      @click="$emit('abandon')"
    />
  </ui-list-group>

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
  UiActionButton, UiDurationDisplay, UiListGroup, UiListRow, UiNoticeBanner, UiNumberPickerSheet, UiSetLegend, icons
} from '@schwarzentracker/ui-kit'
import { clearRest, startRest } from '../../workouts/restTimer.js'
import { exerciseGroups, formatDuration, nextOpenSet, setProgress, workoutDurationMs } from '../../workouts/workoutMetrics.js'
import { WORKOUT_SET_LIMITS, WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import { patchWorkoutSet, pauseWorkout, resumeWorkout } from '../../workouts/workoutStore.js'
import ExerciseNotesSheet from '../exercises/exerciseNotesSheet.vue'
import WorkoutExerciseCard from './workoutExerciseCard.vue'
import WorkoutFeedbackSheet from './workoutFeedbackSheet.vue'
import { setExerciseName } from './workoutFormat.js'

const tickMs = 1000

// Running or paused workout (UI-17 V1): duration with pause, exercises with their sets, feedback and notes.
// Weight and reps save on "Fertig" of the picker, the check saves completedAt (#13). The page owns finish, abandon,
// the badges and the rest timer (sheet and pill); `rest` tells it to open or minimize the rest sheet.
export default defineComponent({
  name: 'WorkoutActive',

  components: {
    UiActionButton,
    UiDurationDisplay,
    UiListGroup,
    UiListRow,
    UiNoticeBanner,
    UiNumberPickerSheet,
    UiSetLegend,
    ExerciseNotesSheet,
    WorkoutExerciseCard,
    WorkoutFeedbackSheet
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
      setProgress,
      setExerciseName
    }
  }
})
</script>
