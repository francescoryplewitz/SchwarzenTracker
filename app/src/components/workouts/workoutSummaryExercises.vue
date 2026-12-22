<template>
  <ui-sortable-list
    :items="items"
    :caption="t('summary.exercises', { count: groups.length })"
    :handle-label="t('workout.overview.handle')"
    :expanded-id="expandedId"
    cards
    locked
    test-id="summary-exercise-list"
  >
    <template #default="{ item, index }">
      <exercise-card-head
        :position="index + 1"
        :name="groupName(t, item.group)"
        :exercise="item.group.exercise"
        :expanded="expandedId === item.id"
        :test-id="`summary-exercise-${item.id}`"
        @toggle="expandedId = expandedId === item.id ? null : item.id"
      >
        <template #badge>
          <ui-status-badge
            v-if="recordSetIds[item.id]"
            tone="positive"
            :icon="icons.tracker.record"
            :label="t('summary.record')"
            :data-test="`summary-exercise-${item.id}-record`"
          />
        </template>
        <template #meta>
          <ui-step-dots
            :items="item.group.sets.map(set => (set.completedAt == null ? 'open' : 'done'))"
            :label="progressText(item.group)"
            :test-id="`summary-exercise-${item.id}-dots`"
          />
          <span
            v-if="item.topSet"
            :data-test="`summary-exercise-${item.id}-top`"
          >{{ setText(item.topSet) }}</span>
          <ui-icon
            v-if="item.group.exercise?.executionFeedback && expandedId !== item.id"
            :class="`workout-feedback--${item.group.exercise.executionFeedback}`"
            :name="feedbackIcons[item.group.exercise.executionFeedback]"
            :label="t('workout.feedback.last', { feedback: t(`workout.feedback.${item.group.exercise.executionFeedback}`) })"
            :data-test="`summary-exercise-${item.id}-feedback-icon`"
          />
          <ui-icon
            v-if="item.note && expandedId !== item.id"
            :name="icons.data.note"
            :label="t('plans.detail.note')"
            :data-test="`summary-exercise-${item.id}-note-icon`"
          />
        </template>
        <template #menu>
          <ui-icon-button
            v-if="item.group.exercise?.executionFeedback && expandedId === item.id"
            :label="t(`summary.feedback.${item.group.exercise.executionFeedback}`)"
            :icon="feedbackIcons[item.group.exercise.executionFeedback]"
            :tone="feedbackTones[item.group.exercise.executionFeedback]"
            :data-test="`summary-exercise-${item.id}-feedback`"
            @click="toggleFeedback(item.group.exercise)"
          />
        </template>
      </exercise-card-head>
    </template>
    <template #expanded="{ item }">
      <div class="workout-summary-exercises__sets">
        <workout-set-row
          v-for="(set, index) in item.group.sets"
          :key="set.id"
          readonly
          :number="index + 1"
          :weight-text="weightText(format, set)"
          :weight-unit="t('summary.units.kg')"
          :reps-text="repsText(set)"
          :reps-unit="t('summary.units.reps')"
          :missed="set.completedAt == null"
          :missed-label="t('summary.missed')"
          :record="set.id === recordSetIds[item.id]"
          :record-label="t('summary.record')"
          :test-id="`summary-exercise-${item.id}-set-${set.id}`"
        />
        <div
          v-if="item.note"
          class="workout-summary-exercises__note ui-mt-small"
          :data-test="`summary-exercise-${item.id}-note`"
        >
          <ui-icon :name="icons.data.note" />{{ item.note }}
        </div>
      </div>
    </template>
  </ui-sortable-list>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiIcon, UiIconButton, UiSortableList, UiStatusBadge, UiStepDots, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { setExecutionFeedback } from '../../exercises/exerciseStore.js'
import { setProgress, topSet } from '../../workouts/workoutMetrics.js'
import ExerciseCardHead from '../exercises/exerciseCardHead.vue'
import { feedbackIcons, groupName, repsText, weightText } from './workoutFormat.js'
import WorkoutSetRow from './workoutSetRow.vue'

const feedbackTones = { POSITIVE: 'positive', NEGATIVE: 'warning' }

// Exercises of a finished workout as the same cards as in the plan and the running workout, read-only: one dot per set,
// the best set, feedback and note as symbols. Tapping a card opens its sets (record highlighted, open ones "nicht
// erledigt"), the newest note of the exercise and the feedback button (a tap switches it, #16)
export default defineComponent({
  name: 'WorkoutSummaryExercises',

  components: { ExerciseCardHead, UiIcon, UiIconButton, UiSortableList, UiStatusBadge, UiStepDots, WorkoutSetRow },

  props: {
    // exerciseGroups of the workout
    groups: { type: Array, required: true },
    // Exercise id → id of its record set
    recordSetIds: { type: Object, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()
    const expandedId = ref(null)

    const items = computed(() => props.groups.map(group => ({
      id: group.exerciseId, group, topSet: topSet(group.sets), note: group.exercise?.notes[0]?.note
    })))

    const progressText = group => t('workout.overview.progress', { done: setProgress(group.sets).done }, group.sets.length)

    const setText = set => `${weightText(format, set)} ${t('summary.units.kg')} × ${repsText(set)}`

    const toggleFeedback = exercise =>
      setExecutionFeedback(exercise, exercise.executionFeedback === 'POSITIVE' ? 'NEGATIVE' : 'POSITIVE')

    return {
      t, icons, format, expandedId, items, progressText, setText, toggleFeedback, feedbackIcons, feedbackTones, groupName, repsText, weightText
    }
  }
})
</script>

<style lang="scss">
// The list gives the expanded area no padding
.workout-summary-exercises__sets {
  padding: 0 var(--ui-space-large) var(--ui-space-large);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.workout-summary-exercises__note {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
  color: var(--ui-text-muted);
}
</style>
