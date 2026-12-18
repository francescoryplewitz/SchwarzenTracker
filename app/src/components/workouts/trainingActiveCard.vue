<template>
  <ui-card
    class="training-active-card"
    :class="{ 'training-active-card--paused': paused }"
    :title="workout.planName"
    test-id="training-active"
  >
    <template #badge>
      <ui-status-badge
        :label="t(paused ? 'training.active.paused' : 'training.active.running')"
        :tone="paused ? 'warning' : 'positive'"
        data-test="training-active-status"
      />
      <ui-status-badge
        v-if="workout.dayType"
        tone="info"
        :label="t(`dayTypes.${workout.dayType}`)"
        data-test="training-active-day"
      />
    </template>
    <template #meta>
      <span data-test="training-active-started">{{ t('training.active.started', { time: timeText(workout.startedAt) }) }}</span>
    </template>
    <div class="training-active-card__metrics ui-mt-small">
      <span
        class="training-active-card__time ui-num"
        role="timer"
        data-test="training-active-duration"
      >{{ formatDuration(workoutDurationMs(workout, now)) }}</span>
      <span
        class="ui-num"
        data-test="training-active-sets"
      >{{ progress.done }}/{{ progress.total }} <small>{{ t('training.active.sets') }}</small></span>
    </div>
    <ui-progress-bar
      class="ui-mt-small"
      :value="progress.done"
      :max="progress.total"
      :label="t('training.active.sets')"
      :muted="paused"
      test-id="training-active-bar"
    />
    <div
      v-if="paused"
      class="training-active-card__line training-active-card__line--paused ui-mt-small"
      data-test="training-active-paused"
    >
      <ui-icon :name="icons.action.pause" />{{ t('training.active.pausedSince', { time: timeText(workout.pausedAt) }) }}
    </div>
    <div
      v-else-if="nextText"
      class="training-active-card__line ui-mt-small"
      data-test="training-active-next"
    >
      {{ nextText }}
    </div>
    <ui-action-button
      block
      class="ui-mt-large"
      :icon="icons.action.play"
      :label="t('training.active.resume')"
      data-test="training-active-action"
      @click="$emit('resume')"
    />
  </ui-card>
</template>

<script>
import { computed, defineComponent, onBeforeUnmount, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiCard, UiIcon, UiProgressBar, UiStatusBadge, icons } from '@schwarzentracker/ui-kit'
import { formatDuration, nextOpenSet, setProgress, workoutDurationMs } from '../../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import { timeText } from './trainingFormat.js'

// Running or paused workout on the training page: status, day, duration, set progress and the next set or the pause time
export default defineComponent({
  name: 'TrainingActiveCard',

  components: { UiActionButton, UiCard, UiIcon, UiProgressBar, UiStatusBadge },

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

    return { t, icons, now, paused, progress, nextText, formatDuration, timeText, workoutDurationMs }
  }
})
</script>

<style lang="scss">
// Running: a mint edge, paused: a warning edge
.training-active-card {
  outline: 1px solid color-mix(in srgb, var(--ui-accent) 50%, transparent);
  outline-offset: -1px;
}

.training-active-card--paused {
  outline-color: color-mix(in srgb, var(--ui-warning) 60%, transparent);
}

.training-active-card__metrics {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: var(--ui-space-small);

  small {
    color: var(--ui-text-muted);
    font-size: var(--ui-font-text);
  }
}

.training-active-card__time {
  font-size: var(--ui-font-title);
  line-height: 1.1;
}

.training-active-card--paused .training-active-card__time,
.training-active-card__line {
  color: var(--ui-text-muted);
}

.training-active-card__line {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
}

.training-active-card__line--paused {
  color: var(--ui-warning);
}
</style>
