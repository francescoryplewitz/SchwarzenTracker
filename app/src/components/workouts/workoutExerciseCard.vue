<template>
  <ui-card
    :title="group.exercise ? group.exercise.name : t('workout.unknownExercise')"
    :test-id="testId"
  >
    <template #badge>
      <ui-icon-button
        v-if="group.exercise?.executionFeedback"
        :label="t('workout.feedback.change', { feedback: t(`workout.feedback.${group.exercise.executionFeedback}`) })"
        :icon="feedbackIcons[group.exercise.executionFeedback]"
        :tone="feedbackTones[group.exercise.executionFeedback]"
        :data-test="`${testId}-feedback`"
        @click="$emit('feedback')"
      />
      <ui-icon-button
        v-else-if="group.exercise && progress.done === progress.total"
        :label="t('workout.feedback.give')"
        :icon="icons.tracker.feedbackClean"
        :data-test="`${testId}-feedback`"
        @click="$emit('feedback')"
      />
      <ui-status-badge
        :tone="progressTone"
        :label="`${progress.done}/${progress.total}`"
        :data-test="`${testId}-progress`"
      />
    </template>
    <template #meta>
      {{ t('workout.exerciseMeta', { rest: format.formatDuration(group.sets[0].restSeconds) }, group.sets.length) }}
    </template>
    <workout-warmup-row
      v-if="warmupVisible"
      :label="t('workout.warmup.label')"
      :rest-text="t('workout.warmup.rest', { time: format.formatDuration(group.workoutExercise.warmupRestSeconds) })"
      :complete="group.workoutExercise.warmupCompletedAt != null"
      :complete-label="t('workout.warmup.complete')"
      :test-id="`${testId}-warmup`"
      @toggle="$emit('warmup')"
    />
    <workout-set-row
      v-for="set in group.sets"
      :key="set.id"
      :number="set.setNumber"
      :target-label="t('workout.target')"
      :target-text="targetText(t, format, set)"
      :weight-text="weightText(format, set)"
      :weight-unit="t('workout.kg')"
      :reps-text="repsText(set)"
      :reps-unit="t('workout.repsUnit')"
      :weight-prefilled="isPrefilled(set, 'weight')"
      :reps-prefilled="isPrefilled(set, 'reps')"
      :complete="set.completedAt != null"
      :weight-label="t('workout.weight')"
      :reps-label="t('workout.reps')"
      :complete-label="t('workout.complete')"
      :test-id="`workout-set-${set.id}`"
      @edit-weight="$emit('edit', set, 'weight')"
      @edit-reps="$emit('edit', set, 'reps')"
      @toggle="$emit('toggle', set)"
    />
    <template
      v-if="group.exercise"
      #footer
    >
      <ui-list-row
        v-if="latestNote"
        :label="latestNote.note"
        :description="noteDateText(latestNote.createdAt)"
        :icon="icons.data.note"
        chevron
        :test-id="`${testId}-note`"
        @click="$emit('notes')"
      />
      <ui-action-button
        v-else
        tone="secondary"
        pill
        :icon="icons.action.add"
        :label="t('workout.addNote')"
        :data-test="`${testId}-add-note`"
        @click="$emit('notes')"
      />
    </template>
  </ui-card>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiCard, UiIconButton, UiListRow, UiStatusBadge, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { setProgress } from '../../workouts/workoutMetrics.js'
import { noteDateText } from '../exercises/exerciseNoteDate.js'
import { repsText, targetText, weightText } from './workoutFormat.js'
import WorkoutSetRow from './workoutSetRow.vue'
import WorkoutWarmupRow from './workoutWarmupRow.vue'

const feedbackIcons = { POSITIVE: icons.tracker.feedbackClean, NEGATIVE: icons.tracker.feedbackIssue }
const feedbackTones = { POSITIVE: 'positive', NEGATIVE: 'warning' }

// One exercise of the running workout (UI-17 V1): feedback icon (neutral once all sets are done without feedback, #16),
// progress, the warm-up row (UI-02 V1) above the set rows and the newest note. The warm-up does not count into the progress;
// its open row disappears once a set is completed without it (#13), a completed warm-up stays visible.
// A value shows as entered when its set is complete or it was saved in this page session (entered), else as prefilled.
export default defineComponent({
  name: 'WorkoutExerciseCard',

  components: { UiActionButton, UiCard, UiIconButton, UiListRow, UiStatusBadge, WorkoutSetRow, WorkoutWarmupRow },

  props: {
    // { exerciseId, exercise (null when not stored), sets, workoutExercise (null in a workout started without) } of exerciseGroups
    group: { type: Object, required: true },
    // Set of "<setId>-weight" / "<setId>-reps" saved in this page session
    entered: { type: Set, required: true },
    testId: { type: String, required: true }
  },

  emits: ['edit', 'toggle', 'warmup', 'feedback', 'notes'],

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()

    const progress = computed(() => setProgress(props.group.sets))
    const progressTone = computed(() => progress.value.done === progress.value.total ? 'positive' : 'info')
    const latestNote = computed(() => props.group.exercise?.notes[0])
    const warmupVisible = computed(() => props.group.workoutExercise != null &&
      (props.group.workoutExercise.warmupCompletedAt != null || progress.value.done === 0))

    const isPrefilled = (set, field) => set.completedAt == null && !props.entered.has(`${set.id}-${field}`)

    return {
      t, icons, format, progress, progressTone, latestNote, warmupVisible, feedbackIcons, feedbackTones,
      isPrefilled, targetText, weightText, repsText, noteDateText
    }
  }
})
</script>
