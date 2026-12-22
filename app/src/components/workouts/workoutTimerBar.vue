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
  />
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiTimerBar } from '@schwarzentracker/ui-kit'
import {
  adjustRest, pauseRest, remainingSeconds, restState, resumeRest, running as restRunning, skipRest
} from '../../workouts/restTimer.js'
import { formatDuration, workoutDurationMs } from '../../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'

const tickMs = 1000

// Timer bar of the running or paused workout (UI-01 V1) for the floating slot of the page: always the ticking duration
// with the pause of the workout (`toggle`, the page pauses and resumes), plus the rest of restTimer.js while one of this
// workout runs, named after its kind (set or warm-up) and the set it leads to. The bar owns the duration ticker and
// operates the rest itself.
export default defineComponent({
  name: 'WorkoutTimerBar',

  components: { UiTimerBar },

  props: {
    // getWorkout record of the page
    workout: { type: Object, required: true },
    // Rest as capsule (false) or panel (true), v-model:expanded
    expanded: { type: Boolean, required: true }
  },

  emits: ['update:expanded', 'toggle'],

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

    return {
      t,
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
