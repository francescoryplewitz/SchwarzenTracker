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
      <div class="workout-overview__row">
        <button
          type="button"
          class="workout-overview__main"
          :class="{ 'workout-overview__main--done': isDone(item.group) }"
          :data-test="`workout-exercise-${item.id}`"
          @click="$emit('update:expandedId', expandedId === item.id ? null : item.id)"
        >
          <span class="workout-overview__position ui-num">
            <ui-icon
              v-if="isDone(item.group)"
              class="workout-overview__check"
              :name="icons.status.positive"
              :data-test="`workout-exercise-${item.id}-icon`"
            />
            <span
              v-else
              :data-test="`workout-exercise-${item.id}-number`"
            >{{ index + 1 }}</span>
          </span>
          <span class="workout-overview__figure">
            <muscle-map
              v-if="item.group.exercise"
              mini
              :labels="muscleLabels(t)"
              :aria-label="t('exercises.detail.muscleMap')"
              :front-label="t('exercises.detail.front')"
              :back-label="t('exercises.detail.backSide')"
              :values="muscleValues(item.group.exercise)"
              :test-id="`workout-exercise-${item.id}-muscles`"
            />
          </span>
          <span class="workout-overview__text">
            <span class="workout-overview__name">
              <span :data-test="`workout-exercise-${item.id}-label`">{{ groupName(t, item.group) }}</span>
              <ui-status-badge
                v-if="item.id === currentExerciseId"
                tone="accent"
                :label="t('workout.overview.current')"
                :data-test="`workout-exercise-${item.id}-current`"
              />
            </span>
            <span
              class="workout-overview__meta"
              :data-test="`workout-exercise-${item.id}-description`"
            >
              <ui-step-dots
                :items="item.group.sets.map(set => (set.completedAt == null ? 'open' : 'done'))"
                :label="progressText(item.group)"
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
            </span>
          </span>
        </button>
        <ui-action-menu
          v-if="expandedId === item.id"
          variant="plain"
          :label="t('workout.actions.more')"
          :actions="menuActions(item.group)"
          :test-id="`workout-exercise-${item.id}-menu`"
          @select="$emit($event, item.group)"
        />
      </div>
    </template>
    <template #expanded="{ item }">
      <workout-overview-sets
        :group="item.group"
        :warmup="steps.some(step => step.kind === 'warmup' && step.group === item.group)"
        :entered="entered"
        :can-add-set="editable && canAddSet(item.group)"
        @edit="(set, field) => $emit('edit', set, field)"
        @toggle="$emit('toggle', $event)"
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
import MuscleMap from '../display/muscleMap.vue'
import { muscleLabels } from '../exercises/exerciseOptions.js'
import { feedbackIcons, groupName } from './workoutFormat.js'
import WorkoutOverviewSets from './workoutOverviewSets.vue'

// Overview of the running workout (UI-06 V1 "Eine Karte je Übung"): a sortable list with one card per exercise:
// number (a check once all sets are done, the card then loses its fill), a mini muscle figure, the name, one dot per
// set, the rest and the execution feedback last given for the exercise, "Jetzt" on the exercise of the current guided step, and the drag handle. Tapping a card expands
// its warm-up and sets (one exercise at a time); only the open card has the menu. Swiping a card to the left removes
// the exercise like "Übung entfernen" of the menu. Below the list "Workout abbrechen"; "Übung hinzufügen" is in the
// timer bar of the page. The menu keeps one set per exercise and one exercise per workout: "Letzten Satz entfernen" is
// missing for a single set, "Übung entfernen" for the only exercise. A workout that is not editable (started before
// workout exercises were stored) offers none of the structure actions. State and actions live in workoutActive.vue.
export default defineComponent({
  name: 'WorkoutOverview',

  components: { UiActionButton, UiActionMenu, UiIcon, UiSortableList, UiStatusBadge, UiStepDots, MuscleMap, WorkoutOverviewSets },

  props: {
    // exerciseGroups and workoutSteps of the workout
    groups: { type: Array, required: true },
    steps: { type: Array, required: true },
    // Exercise of the current guided step, null when every set is done
    currentExerciseId: { type: String, default: null },
    // Exercise that shows its sets, v-model:expanded-id
    expandedId: { type: String, default: null },
    // Set of "<setId>-weight" / "<setId>-reps" saved in this page session
    entered: { type: Set, required: true },
    // Sets and exercises can be added and removed, exercises sorted (every exercise has its workout exercise)
    editable: { type: Boolean, required: true }
  },

  emits: [
    'update:expandedId', 'edit', 'toggle', 'warmup', 'add-set', 'remove-last-set', 'remove-exercise', 'continue', 'notes',
    'details', 'reorder', 'abandon'
  ],

  setup (props) {
    const { t } = useI18n()
    const format = useUiFormat()

    // An exercise is in the workout once (#5), so its id names the row
    const isDone = group => group.sets.every(set => set.completedAt != null)

    // A finished exercise is a card without fill
    const items = computed(() => props.groups.map(group => ({ id: group.exerciseId, group, muted: isDone(group) })))

    const muscleValues = exercise => Object.fromEntries(exercise.muscleGroups.map(key => [key, 1]))

    // Read out for the dots: "1/3 Sätze"
    const progressText = group => t('workout.overview.progress', {
      done: setProgress(group.sets).done
    }, group.sets.length)

    // Notes and details need the stored exercise
    const menuActions = group => [
      { key: 'continue', label: t('workout.actions.continue'), icon: icons.action.play },
      ...(group.exercise
        ? [
            { key: 'notes', label: t('workout.actions.notes'), icon: icons.data.note },
            { key: 'details', label: t('workout.actions.details'), icon: icons.status.infoOutline }
          ]
        : []),
      ...(props.editable && group.sets.length > 1 ? [{ key: 'remove-last-set', label: t('workout.actions.removeLastSet'), icon: icons.action.close }] : []),
      ...(props.editable && props.groups.length > 1
        ? [{ key: 'remove-exercise', label: t('workout.actions.removeExercise'), icon: icons.action.delete, tone: 'negative' }]
        : [])
    ]

    return { t, icons, format, items, isDone, muscleValues, progressText, menuActions, canAddSet, feedbackIcons, groupName, muscleLabels }
  }
})
</script>

<style lang="scss">
.workout-overview__row {
  display: flex;
  align-items: center;
  min-width: 0;
}

.workout-overview__main {
  display: flex;
  flex: 1;
  align-items: center;
  gap: var(--ui-space-small);
  min-width: 0;
  padding: var(--ui-space-small) 0 var(--ui-space-small) var(--ui-space-large);
  border: 0;
  background: none;
  color: var(--ui-text);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
  text-align: left;
  cursor: pointer;
}

.workout-overview__main--done {
  color: var(--ui-text-muted);
}

.workout-overview__position {
  flex: none;
  width: 24px;
  text-align: center;
}

.workout-overview__check {
  color: var(--ui-positive);
  font-size: 22px;
}

// Keeps its place for an exercise that is gone, so the names stay in one line
.workout-overview__figure {
  flex: none;
  width: 44px;
}

.workout-overview__text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}

.workout-overview__name,
.workout-overview__meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0 var(--ui-space-small);
}

.workout-overview__meta {
  color: var(--ui-text-muted);
}
</style>
