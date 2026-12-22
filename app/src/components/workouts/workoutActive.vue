<template>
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
        @click="$emit('resume')"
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
    @warmup="toggleWarmup(group)"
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
import { computed, defineComponent, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiInlineGroup, UiNoticeBanner, UiNumberPickerSheet, icons
} from '@schwarzentracker/ui-kit'
import { clearRest, restState, startRest } from '../../workouts/restTimer.js'
import { exerciseGroups, nextOpenSet, setExerciseName } from '../../workouts/workoutMetrics.js'
import { WORKOUT_SET_LIMITS, WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import { patchWorkoutExercise, patchWorkoutSet } from '../../workouts/workoutStore.js'
import ExerciseNotesSheet from '../exercises/exerciseNotesSheet.vue'
import WorkoutExerciseCard from './workoutExerciseCard.vue'
import WorkoutFeedbackSheet from './workoutFeedbackSheet.vue'
import WorkoutSetLegend from './workoutSetLegend.vue'

// Running or paused workout (UI-17 V1): exercises with their warm-up and sets, feedback and notes.
// Weight and reps save on "Fertig" of the picker, the checks save completedAt (#13) and warmupCompletedAt and start
// the rest. The page owns pause and resume (`resume` of the paused banner), finish, abandon, the badges and the
// timer bar; `rest` tells it to expand or collapse the rest in the bar.
export default defineComponent({
  name: 'WorkoutActive',

  components: {
    UiActionButton,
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

  emits: ['abandon', 'resume', 'rest'],

  setup (props, { emit }) {
    const { t } = useI18n()
    // Values saved in this page session show as entered (see workoutExerciseCard)
    const entered = reactive(new Set())
    const editing = ref(null)
    const pickerOpen = ref(false)
    const pickedValue = ref(null)
    const feedbackExercise = ref(null)
    const notesExercise = ref(null)

    const paused = computed(() => props.workout.status === WORKOUT_STATUSES.paused)
    const groups = computed(() => exerciseGroups(props.workout.sets, props.workout.exercises))
    const unitLabels = { weight: t('workout.kg'), reps: t('workout.repsUnit') }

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

    // A rest names the set it leads to in the timer bar and in the notification at its end
    const startRestTo = (nextSet, { titleKey, ...rest }) => {
      const next = { setNumber: nextSet.setNumber, exerciseName: setExerciseName(t, nextSet) }
      return startRest({
        workoutId: props.workout.id,
        next,
        title: t(titleKey),
        body: t('restTimer.notificationBody', { number: next.setNumber, exercise: next.exerciseName }),
        ...rest
      })
    }

    // The rest starts after every set but the last open one of the workout (#11), not while the workout is paused.
    // After the last open one a rest that still runs ends: it would announce a set that is done
    const startRestAfter = async (set) => {
      if (paused.value) {
        return
      }
      const next = nextOpenSet(props.workout.sets)
      if (next == null) {
        await clearRest()
        return
      }
      await startRestTo(next, { kind: 'set', setId: set.id, seconds: set.restSeconds, titleKey: 'restTimer.notificationTitle' })
    }

    // The warm-up row shows only while no set of the exercise is completed or the warm-up is done, so a check always
    // has a first open set to lead to. The check stores the warm-up and, unless the workout is paused, starts the
    // warm-up rest and expands it (a rest of 0 s does not start and leaves the bar as it is); removing it ends that
    // rest (#12)
    const toggleWarmup = async ({ workoutExercise, sets }) => {
      if (workoutExercise.warmupCompletedAt != null) {
        await patchWorkoutExercise(workoutExercise, { warmupCompletedAt: null })
        if (restState.value?.workoutExerciseId === workoutExercise.id) {
          await clearRest()
        }
        return
      }
      await patchWorkoutExercise(workoutExercise, { warmupCompletedAt: new Date().toISOString() })
      if (paused.value) {
        return
      }
      await startRestTo(nextOpenSet(sets), {
        kind: 'warmup',
        workoutExerciseId: workoutExercise.id,
        seconds: workoutExercise.warmupRestSeconds,
        titleKey: 'restTimer.warmupNotificationTitle'
      })
      if (restState.value?.workoutExerciseId === workoutExercise.id) {
        emit('rest', true)
      }
    }

    // After the last set of an exercise the feedback sheet opens (#16), the rest keeps running in the timer bar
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
      openPicker,
      savePicked,
      toggleSet,
      toggleWarmup,
      setExerciseName
    }
  }
})
</script>
