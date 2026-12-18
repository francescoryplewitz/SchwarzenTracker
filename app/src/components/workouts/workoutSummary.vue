<template>
  <ui-card
    :title="workout.planName"
    test-id="summary-head"
  >
    <template #badge>
      <ui-status-badge
        :tone="completed ? 'positive' : 'warning'"
        :label="t(`summary.status.${workout.status}`)"
        data-test="summary-status"
      />
      <ui-status-badge
        v-if="workout.dayType"
        tone="info"
        :label="t(`dayTypes.${workout.dayType}`)"
        data-test="summary-day"
      />
    </template>
    <template #meta>
      <span data-test="summary-date">{{ startedText }}</span>
      <span
        v-if="!completed"
        data-test="summary-abandoned"
      >{{ t('summary.abandonedHint') }}</span>
    </template>
  </ui-card>
  <ui-card
    v-if="records.length"
    :title="t('summary.records.title', records.length)"
    test-id="summary-records"
  >
    <template #badge>
      <ui-status-badge
        tone="positive"
        :icon="icons.tracker.record"
        :label="t('summary.records.badge')"
      />
    </template>
    <template #meta>
      {{ t('summary.records.subtitle') }}
    </template>
    <ui-list-row
      v-for="record in records"
      :key="record.setId"
      :label="exerciseName(record.exerciseId)"
      :description="recordText(record)"
      :clickable="false"
      :test-id="`summary-record-${record.exerciseId}`"
    >
      <template #end>
        <ui-status-badge
          tone="positive"
          :label="deltaText(record)"
          :data-test="`summary-record-${record.exerciseId}-delta`"
        />
      </template>
    </ui-list-row>
  </ui-card>
  <stat-grid>
    <stat-tile
      wide
      :label="t('summary.tiles.duration')"
      :description="t('summary.tiles.durationHint')"
      :value="durationText"
      :icon="icons.data.duration"
      test-id="summary-duration"
    />
    <stat-tile
      :label="t('summary.tiles.sets')"
      :value="progress.done"
      :unit="`/${progress.total}`"
      :icon="icons.tracker.sets"
      test-id="summary-sets"
    />
    <stat-tile
      :label="t('summary.tiles.volume')"
      :value="format.formatNumber(workoutVolume(workout.sets), { decimals: 0 })"
      :unit="t('summary.units.kg')"
      :icon="icons.tracker.weight"
      test-id="summary-volume"
    />
    <stat-tile
      :label="t('summary.tiles.exercises')"
      :value="groups.length"
      :icon="icons.tracker.exercise"
      test-id="summary-exercises"
    />
    <stat-tile
      :label="t('summary.tiles.records')"
      :value="records.length"
      :accent="records.length > 0"
      :icon="icons.tracker.record"
      test-id="summary-record-count"
    />
  </stat-grid>
  <div
    class="ui-eyebrow"
    data-test="summary-exercises-caption"
  >
    {{ t('summary.exercises', { count: groups.length }) }}
  </div>
  <workout-summary-exercise
    v-for="group in groups"
    :key="group.exerciseId"
    :exercise="group.exercise"
    :sets="group.sets"
    :record-set-id="recordSetIds[group.exerciseId]"
    :test-id="`summary-exercise-${group.exerciseId}`"
  />
  <ui-action-button
    v-if="justFinished"
    block
    :label="t('summary.done')"
    :icon="icons.form.check"
    data-test="summary-done"
    @click="$emit('done')"
  />
  <ui-confirm-dialog
    :model-value="confirmDelete"
    :title="t('summary.delete.title')"
    :message="t('summary.delete.message')"
    :confirm-label="t('summary.delete.confirm')"
    :cancel-label="t('summary.delete.cancel')"
    :icon="icons.action.delete"
    @update:model-value="$emit('update:confirmDelete', $event)"
    @confirm="remove"
  />
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiCard, UiConfirmDialog, UiListRow, UiStatusBadge, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { completedSetsOfExercises, deleteWorkout } from '../../workouts/workoutStore.js'
import {
  exerciseGroups, formatDuration, personalRecords, setProgress, workoutDurationMs, workoutVolume
} from '../../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import WorkoutSummaryExercise from './workoutSummaryExercise.vue'
import StatGrid from '../display/statGrid.vue'
import StatTile from '../display/statTile.vue'

// Summary of a completed or abandoned workout (UI-19 V1). The page places it in UiAppPage and owns back and the menu;
// "Löschen" in the menu sets v-model:confirmDelete, the component confirms, deletes and emits "deleted".
export default defineComponent({
  name: 'WorkoutSummary',

  components: {
    UiActionButton,
    UiCard,
    UiConfirmDialog,
    UiListRow,
    StatGrid,
    StatTile,
    UiStatusBadge,
    WorkoutSummaryExercise
  },

  props: {
    // getWorkout record
    workout: { type: Object, required: true },
    // Right after finishing: "Fertig" at the bottom
    justFinished: { type: Boolean, default: false },
    // Delete confirmation open
    confirmDelete: { type: Boolean, default: false }
  },

  emits: ['done', 'deleted', 'update:confirmDelete'],

  setup (props, { emit }) {
    const { t, locale } = useI18n()
    const format = useUiFormat()
    const records = ref([])

    const completed = computed(() => props.workout.status === WORKOUT_STATUSES.completed)
    const groups = computed(() => exerciseGroups(props.workout.sets))
    const progress = computed(() => setProgress(props.workout.sets))
    const recordSetIds = computed(() => Object.fromEntries(records.value.map(record => [record.exerciseId, record.setId])))
    const durationText = computed(() => formatDuration(workoutDurationMs(props.workout)))
    const startedText = computed(() => new Intl.DateTimeFormat(locale.value, {
      weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit'
    }).format(new Date(props.workout.startedAt)))

    const loadRecords = async (exerciseIds) => {
      records.value = personalRecords(props.workout.sets, await completedSetsOfExercises(exerciseIds, props.workout.startedAt))
    }

    const exerciseIds = groups.value.map(group => group.exerciseId)
    // Records only for completed workouts: abandoned ones do not count in the history either (#29)
    if (completed.value) {
      loadRecords(exerciseIds)
    }

    const exerciseName = id => groups.value.find(group => group.exerciseId === id).exercise?.name ?? t('workout.unknownExercise')

    const recordText = record => record.type === 'WEIGHT'
      ? t('summary.records.weight', { weight: format.formatNumber(record.weight), previous: format.formatNumber(record.weight - record.delta) })
      : t('summary.records.reps', { reps: record.reps, weight: format.formatNumber(record.weight), previous: record.reps - record.delta })

    const deltaText = record => record.type === 'WEIGHT'
      ? t('summary.records.weightDelta', { delta: format.formatNumber(record.delta) })
      : t('summary.records.repsDelta', { delta: record.delta })

    const remove = async () => {
      await deleteWorkout(props.workout)
      emit('deleted')
    }

    return {
      t,
      icons,
      format,
      records,
      completed,
      groups,
      progress,
      recordSetIds,
      durationText,
      startedText,
      workoutVolume,
      exerciseName,
      recordText,
      deltaText,
      remove
    }
  }
})
</script>
