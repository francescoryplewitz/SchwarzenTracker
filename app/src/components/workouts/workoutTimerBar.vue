<template>
  <ui-timer-bar
    :expanded="expanded"
    :duration="formatDuration(workoutDurationMs(workout, now))"
    :paused="paused"
    :rest-remaining-seconds="rest ? remainingSeconds : null"
    :rest-total-seconds="rest?.totalSeconds"
    :rest-running="restRunning"
    :pause-label="t('workout.pause')"
    :resume-label="t('workout.resume')"
    :duration-label="paused ? t('workout.durationPaused') : t('workout.durationRunning')"
    :rest-label="rest ? t(`workout.rest.${rest.kind}`) : ''"
    :next-label="nextLabel"
    :total-label="t('workout.rest.total')"
    :minus-label="t('workout.rest.minus')"
    :plus-label="t('workout.rest.plus')"
    :skip-label="t('workout.rest.skip')"
    :rest-pause-label="t('workout.rest.pause')"
    :rest-resume-label="t('workout.rest.resume')"
    :collapse-label="t('workout.rest.collapse')"
    @update:expanded="$emit('update:expanded', $event)"
    @toggle="$emit('toggle')"
    @rest-pause="pauseRest"
    @rest-resume="resumeRest"
    @adjust="adjustRest"
    @skip="skipRest"
  >
    <template #start>
      <ui-icon-button
        :label="t('workout.back')"
        :icon="icons.navigation.back"
        data-test="workout-back"
        @click="$emit('leave')"
      />
    </template>
    <template
      v-if="guided || addable"
      #action
    >
      <ui-icon-button
        :variant="action.variant"
        :label="action.label"
        :icon="action.icon"
        :data-test="action.testId"
        @click="$emit(action.event)"
      />
    </template>
  </ui-timer-bar>
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiIconButton, UiTimerBar, icons } from '@schwarzentracker/ui-kit'
import {
  adjustRest, pauseRest, remainingSeconds, restState, resumeRest, running as restRunning, skipRest
} from '../../workouts/restTimer.js'
import { formatDuration, isStepDone, workoutDurationMs } from '../../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import { withSide } from './workoutFormat.js'

const tickMs = 1000

// Timer bar of the running or paused workout (UI-01 V1) for the floating slot of the page: always the ticking duration
// with the pause of the workout (`toggle`, the page pauses and resumes), plus the rest of restTimer.js while one of this
// workout runs, named after its kind (set or warm-up) and the set it leads to. The bar owns the duration ticker and
// operates the rest itself. One bar in three groups (UI-07/UI-08 V1): "back" of the page (`leave`), the timer and one
// round action. In the guided view the action checks the step off; on a step that is done already (reached by
// swiping back) it removes the check (#21); without a step every set is done and it finishes the workout (#20). In the
// overview of an editable workout the action is "Übung hinzufügen". Steps change by swiping (workoutGuided.vue).
export default defineComponent({
  name: 'WorkoutTimerBar',

  components: { UiIconButton, UiTimerBar },

  props: {
    // getWorkout record of the page
    workout: { type: Object, required: true },
    // Rest as capsule (false) or panel (true), v-model:expanded
    expanded: { type: Boolean, required: true },
    // Guided view: the action is the main action of `step` (null when every set is done)
    guided: { type: Boolean, default: false },
    step: { type: Object, default: null },
    // Side the action checks or unchecks, null without sides
    side: { type: String, default: null },
    // Overview of an editable workout: the bar holds "Übung hinzufügen"
    addable: { type: Boolean, default: false }
  },

  emits: ['update:expanded', 'toggle', 'leave', 'check', 'finish', 'add-exercise'],

  setup (props) {
    const { t } = useI18n()
    const now = ref(Date.now())
    const ticker = setInterval(() => {
      now.value = Date.now()
    }, tickMs)
    onBeforeUnmount(() => clearInterval(ticker))

    const paused = computed(() => props.workout.status === WORKOUT_STATUSES.paused)
    const rest = computed(() => (restState.value?.workoutId === props.workout.id ? restState.value : null))
    const nextLabel = computed(() => (rest.value?.next
      ? t(`workout.rest.${rest.value.kind}Next`, { number: rest.value.next.setNumber, exercise: rest.value.next.exerciseName })
      : ''))

    const action = computed(() => {
      if (!props.guided) {
        return { event: 'add-exercise', testId: 'workout-add-exercise', variant: 'outline', icon: icons.action.add, label: t('workout.actions.addExercise') }
      }
      if (!props.step) {
        return { event: 'finish', testId: 'workout-guided-finish', variant: 'solid', icon: icons.tracker.finish, label: t('workout.guided.finish') }
      }
      if (isStepDone(props.step)) {
        return { event: 'check', testId: 'workout-guided-uncheck', variant: 'outline', icon: icons.action.undo, label: withSide(t, t('workout.guided.uncheck'), props.side) }
      }
      return {
        event: 'check',
        testId: 'workout-guided-check',
        variant: 'solid',
        icon: icons.form.check,
        label: props.step.kind === 'warmup' ? t('workout.warmup.complete') : withSide(t, t('workout.complete'), props.side)
      }
    })

    return {
      t,
      icons,
      action,
      now,
      paused,
      rest,
      nextLabel,
      remainingSeconds,
      restRunning,
      adjustRest,
      pauseRest,
      resumeRest,
      skipRest,
      formatDuration,
      workoutDurationMs
    }
  }
})
</script>
