<template>
  <ui-card
    :title="exercise ? exercise.name : t('workout.unknownExercise')"
    :test-id="testId"
  >
    <template #badge>
      <span class="row items-center no-wrap q-gutter-x-sm">
        <ui-icon-button
          v-if="exercise?.executionFeedback"
          :label="t(`summary.feedback.${exercise.executionFeedback}`)"
          :icon="feedbackIcons[exercise.executionFeedback]"
          :tone="feedbackTones[exercise.executionFeedback]"
          :data-test="`${testId}-feedback`"
          @click="toggleFeedback"
        />
        <ui-status-badge
          tone="neutral"
          :dot="false"
          :label="`${progress.done}/${progress.total}`"
          :data-test="`${testId}-progress`"
        />
      </span>
    </template>
    <ui-set-row
      v-for="(set, index) in sets"
      :key="set.id"
      readonly
      :number="index + 1"
      :weight-text="weightText(format, set)"
      :weight-unit="t('summary.units.kg')"
      :reps-text="repsText(set)"
      :reps-unit="t('summary.units.reps')"
      :missed="set.completedAt == null"
      :missed-label="t('summary.missed')"
      :record="set.id === recordSetId"
      :record-label="t('summary.record')"
      :test-id="`${testId}-set-${set.id}`"
    />
    <template
      v-if="note"
      #footer
    >
      <span :data-test="`${testId}-note`">
        <q-icon
          class="q-mr-sm"
          :name="icons.data.note"
        />{{ note }}
      </span>
    </template>
  </ui-card>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard, UiIconButton, UiSetRow, UiStatusBadge, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { setExecutionFeedback } from '../../exercises/exerciseStore.js'
import { setProgress } from '../../workouts/workoutMetrics.js'
import { repsText, weightText } from './workoutFormat.js'

const feedbackIcons = { POSITIVE: icons.tracker.feedbackClean, NEGATIVE: icons.tracker.feedbackIssue }
const feedbackTones = { POSITIVE: 'positive', NEGATIVE: 'warning' }

// One exercise of the summary (UI-19): its sets read-only, the record set highlighted, open sets "nicht erledigt",
// the feedback symbol (a tap switches it, #16) and the newest note of the exercise
export default defineComponent({
  name: 'WorkoutSummaryExercise',

  components: { UiCard, UiIconButton, UiSetRow, UiStatusBadge },

  props: {
    // Local exercise record, null when it is not stored ("Unbekannte Übung")
    exercise: { type: Object, default: null },
    sets: { type: Array, required: true },
    recordSetId: { type: String, default: null },
    testId: { type: String, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()

    const progress = computed(() => setProgress(props.sets))
    const note = computed(() => props.exercise?.notes[0]?.note)

    const toggleFeedback = () =>
      setExecutionFeedback(props.exercise, props.exercise.executionFeedback === 'POSITIVE' ? 'NEGATIVE' : 'POSITIVE')

    return { t, icons, format, feedbackIcons, feedbackTones, progress, note, toggleFeedback, weightText, repsText }
  }
})
</script>
