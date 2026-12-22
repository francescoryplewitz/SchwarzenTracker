<template>
  <ui-sortable-list
    :items="items"
    :handle-label="t('workout.overview.handle')"
    :expanded-id="expandedId"
    cards
    :removable="editable && groups.length > 1"
    test-id="workout-overview"
    @reorder="(ids, moved) => $emit('reorder', ids, moved)"
    @remove="$emit('remove-exercise', groups.find(group => group.exerciseId === $event))"
  >
    <template #default="{ item, index }">
      <exercise-card-head
        :position="index + 1"
        :name="groupName(t, item.group)"
        :exercise="item.group.exercise"
        :done="isDone(item.group)"
        :expanded="expandedId === item.id"
        :test-id="`workout-exercise-${item.id}`"
        @toggle="$emit('update:expandedId', expandedId === item.id ? null : item.id)"
      >
        <template #badge>
          <ui-status-badge
            v-if="item.id === currentExerciseId"
            tone="accent"
            :label="t('workout.overview.current')"
            :data-test="`workout-exercise-${item.id}-current`"
          />
        </template>
        <template #meta>
          <span
            v-if="modeText(item.group)"
            class="workout-overview__mode"
            :data-test="`workout-exercise-${item.id}-mode`"
          >{{ modeText(item.group) }}</span>
          <ui-step-dots
            :items="item.group.sets.map(setDot)"
            :label="dotsLabel(t, progressText(item.group), item.group.sets)"
            :test-id="`workout-exercise-${item.id}-dots`"
          />
          {{ t('workout.overview.rest', { rest: format.formatDuration(item.group.sets[0].restSeconds) }) }}
          <ui-icon
            v-if="item.group.exercise?.executionFeedback"
            :class="`workout-feedback--${item.group.exercise.executionFeedback}`"
            :name="feedbackIcons[item.group.exercise.executionFeedback]"
            :label="t('workout.feedback.last', { feedback: t(`workout.feedback.${item.group.exercise.executionFeedback}`) })"
            :data-test="`workout-exercise-${item.id}-feedback`"
          />
        </template>
        <template #menu>
          <ui-action-menu
            v-if="expandedId === item.id"
            variant="plain"
            :label="t('workout.actions.more')"
            :actions="menuActions(item.group)"
            :test-id="`workout-exercise-${item.id}-menu`"
            @select="$emit($event, item.group)"
          />
        </template>
      </exercise-card-head>
    </template>
    <template #expanded="{ item }">
      <workout-overview-sets
        :group="item.group"
        :warmup="steps.some(step => step.kind === 'warmup' && step.group === item.group)"
        :entered="entered"
        :can-add-set="editable && canAddSet(item.group)"
        @edit="(set, field, side) => $emit('edit', set, field, side)"
        @toggle="(set, side) => $emit('toggle', set, side)"
        @warmup="$emit('warmup', item.group)"
        @add-set="$emit('add-set', item.group)"
        @continue="$emit('continue', item.group)"
      />
    </template>
  </ui-sortable-list>
  <ui-action-button
    class="ui-mt-large ui-mb-large"
    tone="negative"
    block
    :label="t('workout.abandon')"
    data-test="workout-abandon"
    @click="$emit('abandon')"
  />
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiActionMenu, UiIcon, UiSortableList, UiStatusBadge, UiStepDots, icons, useUiFormat
} from '@schwarzentracker/ui-kit'
import { canAddSet, setProgress } from '../../workouts/workoutMetrics.js'
import ExerciseCardHead from '../exercises/exerciseCardHead.vue'
import { dotsLabel, feedbackIcons, groupName, isGroupUnilateral, setDot, switchActions } from './workoutFormat.js'
import WorkoutOverviewSets from './workoutOverviewSets.vue'

// Overview of the running workout (UI-06 V1 "Eine Karte je Übung"): a sortable list with one card per exercise:
// number (a check once all sets are done, the card then loses its fill), a mini muscle figure, the name, one dot per
// set, the rest and the execution feedback last given for the exercise, "Jetzt" on the exercise of the current guided step, and the drag handle. Tapping a card expands
// its warm-up and sets (one exercise at a time); only the open card has the menu. Swiping a card to the left removes
// the exercise like "Übung entfernen" of the menu. Below the list "Workout abbrechen"; "Übung hinzufügen" is in the
// timer bar of the page. The menu keeps one set per exercise and one exercise per workout: "Letzten Satz entfernen" is
// missing for a single set, "Einseitig/Beidseitig trainieren" without switchTarget, "Übung entfernen" for the only exercise. A workout that is not editable (started before
// workout exercises were stored) offers none of the structure actions. State and actions live in workoutActive.vue.
export default defineComponent({
  name: 'WorkoutOverview',

  components: { UiActionButton, UiActionMenu, UiIcon, UiSortableList, UiStatusBadge, UiStepDots, ExerciseCardHead, WorkoutOverviewSets },

  props: {
    // exerciseGroups and workoutSteps of the workout
    groups: { type: Array, required: true },
    steps: { type: Array, required: true },
    // Exercise of the current guided step, null when every set is done
    currentExerciseId: { type: String, default: null },
    // Exercise that shows its sets, v-model:expanded-id
    expandedId: { type: String, default: null },
    // Set of "<setId>-<field>" saved in this page session (isPrefilled)
    entered: { type: Set, required: true },
    // Sets and exercises can be added and removed, exercises sorted (every exercise has its workout exercise)
    editable: { type: Boolean, required: true }
  },

  emits: [
    'update:expandedId', 'edit', 'toggle', 'warmup', 'add-set', 'switch-mode', 'remove-last-set', 'remove-exercise', 'continue', 'notes',
    'details', 'reorder', 'abandon'
  ],

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()

    // An exercise is in the workout once (#5), so its id names the row
    const isDone = group => group.sets.every(set => set.completedAt != null)

    // A finished exercise is a card without fill
    const items = computed(() => props.groups.map(group => ({ id: group.exerciseId, group, muted: isDone(group) })))

    // Read out for the dots, shown with the mode: "1/3 Sätze"
    const progressText = group => t('workout.overview.progress', {
      done: setProgress(group.sets).done
    }, group.sets.length)

    // "Einseitig · 1/3 Sätze", "Beidseitig · 1/3 Sätze" only when the exercise allows both modes
    const modeText = (group) => {
      const unilateral = isGroupUnilateral(group)
      return unilateral || group.exercise?.laterality === 'EITHER'
        ? t('workout.overview.mode', { mode: t(unilateral ? 'modes.unilateral' : 'modes.bilateral'), progress: progressText(group) })
        : null
    }

    // Notes and details need the stored exercise
    const menuActions = group => [
      { key: 'continue', label: t('workout.actions.continue'), icon: icons.action.play },
      ...(group.exercise
        ? [
            { key: 'notes', label: t('workout.actions.notes'), icon: icons.data.note },
            { key: 'details', label: t('workout.actions.details'), icon: icons.status.infoOutline }
          ]
        : []),
      ...(props.editable ? switchActions(t, group) : []),
      ...(props.editable && group.sets.length > 1 ? [{ key: 'remove-last-set', label: t('workout.actions.removeLastSet'), icon: icons.action.close }] : []),
      ...(props.editable && props.groups.length > 1
        ? [{ key: 'remove-exercise', label: t('workout.actions.removeExercise'), icon: icons.action.delete, tone: 'negative' }]
        : [])
    ]

    return {
      t, icons, format, items, isDone, modeText, progressText, menuActions, canAddSet, dotsLabel, feedbackIcons, groupName, setDot
    }
  }
})
</script>

<style lang="scss">
// Mode and progress on their own line above dots and rest
.workout-overview__mode {
  flex-basis: 100%;
}
</style>
