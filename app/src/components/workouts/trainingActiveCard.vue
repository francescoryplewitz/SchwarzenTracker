<template>
  <ui-workout-status-card
    :title="workout.planName"
    :status-label="t(paused ? 'training.active.paused' : 'training.active.running')"
    :paused="paused"
    :started-text="t('training.active.started', { time: timeText(workout.startedAt) })"
    :duration="formatDuration(workoutDurationMs(workout, now))"
    :done="progress.done"
    :total="progress.total"
    :sets-label="t('training.active.sets')"
    :next-text="nextText"
    :paused-text="paused ? t('training.active.pausedSince', { time: timeText(workout.pausedAt) }) : undefined"
    :action-label="t('training.active.resume')"
    test-id="training-active"
    @action="$emit('resume')"
  >
    <template #badges>
      <ui-status-badge
        v-if="workout.dayType"
        tone="info"
        :dot="false"
        :label="t(`dayTypes.${workout.dayType}`)"
        data-test="training-active-day"
      />
    </template>
  </ui-workout-status-card>
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiStatusBadge, UiWorkoutStatusCard } from '@schwarzentracker/ui-kit'
import { formatDuration, nextOpenSet, setProgress, workoutDurationMs } from '../../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import { timeText } from './trainingFormat.js'

export default defineComponent({
  name: 'TrainingActiveCard',

  components: { UiStatusBadge, UiWorkoutStatusCard },

  props: {
    // Running or paused workout with its sets (getActiveWorkout)
    workout: { type: Object, required: true }
  },

  emits: ['resume'],

  setup (props) {
    const { t } = useI18n()
    const now = ref(Date.now())
    const timer = setInterval(() => {
      now.value = Date.now()
    }, 1000)
    onBeforeUnmount(() => clearInterval(timer))

    const paused = computed(() => props.workout.status === WORKOUT_STATUSES.paused)
    const progress = computed(() => setProgress(props.workout.sets))

    // "Als Nächstes: Latziehen · Satz 2 von 3"; nothing once all sets are done
    const nextText = computed(() => {
      const next = nextOpenSet(props.workout.sets)
      if (next == null) {
        return undefined
      }
      const total = props.workout.sets.filter(set => set.planExerciseId === next.planExerciseId && set.exerciseId === next.exerciseId).length
      const exercise = next.exercise?.name ?? t('workout.unknownExercise')
      return t('training.active.next', { exercise, number: next.setNumber, total })
    })

    return { t, now, paused, progress, nextText, formatDuration, timeText, workoutDurationMs }
  }
})
</script>
