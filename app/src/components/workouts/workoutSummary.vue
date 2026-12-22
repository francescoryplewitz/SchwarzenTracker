<template>
  <muscle-card
    :set-count="progress.done"
    :values="completedSetsPerMuscleGroup(workout.sets)"
    test-id="summary-muscles"
  >
    <template
      v-if="!completed"
      #meta
    >
      <span data-test="summary-abandoned">{{ t('summary.abandonedHint') }}</span>
    </template>
  </muscle-card>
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
      :wrap="isUnilateralRecord(record)"
      :clickable="false"
      :test-id="`summary-record-${record.setId}`"
    >
      <template #end>
        <ui-status-badge
          tone="positive"
          :label="deltaText(record)"
          :data-test="`summary-record-${record.setId}-delta`"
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
  <workout-summary-exercises
    :groups="groups"
    :record-set-ids="recordSetIds"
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
  completedSetsPerMuscleGroup, exerciseGroups, formatDuration, personalRecords, setProgress, workoutDurationMs, workoutVolume
} from '../../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import MuscleCard from '../display/muscleCard.vue'
import WorkoutSummaryExercises from './workoutSummaryExercises.vue'
import StatGrid from '../display/statGrid.vue'
import StatTile from '../display/statTile.vue'

// Summary of a completed or abandoned workout (UI-19 V1). The page places it in UiAppPage and owns date,
// badges, back and the menu; on top the muscle graphic of the completed sets like on the plan page.
// "Löschen" in the menu sets v-model:confirmDelete, the component confirms, deletes and emits "deleted".
export default defineComponent({
  name: 'WorkoutSummary',

  components: {
    MuscleCard,
    UiActionButton,
    UiCard,
    UiConfirmDialog,
    UiListRow,
    StatGrid,
    StatTile,
    UiStatusBadge,
    WorkoutSummaryExercises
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
    const { t } = useI18n()
    const format = useUiFormat()
    const records = ref([])

    const completed = computed(() => props.workout.status === WORKOUT_STATUSES.completed)
    const groups = computed(() => exerciseGroups(props.workout.sets))
    const progress = computed(() => setProgress(props.workout.sets))
    const recordSetIds = computed(() => records.value.map(record => record.setId))
    const durationText = computed(() => formatDuration(workoutDurationMs(props.workout)))

    const loadRecords = async (exerciseIds) => {
      records.value = personalRecords(props.workout.sets, await completedSetsOfExercises(exerciseIds, props.workout.startedAt))
    }

    const exerciseIds = groups.value.map(group => group.exerciseId)
    // Records only for completed workouts: abandoned ones do not count in the history either (#29)
    if (completed.value) {
      loadRecords(exerciseIds)
    }

    const exerciseName = id => groups.value.find(group => group.exerciseId === id).exercise?.name ?? t('workout.unknownExercise')

    const isUnilateralRecord = record => props.workout.sets.find(set => set.id === record.setId).unilateral

    const gainText = record => record.type === 'WEIGHT'
      ? t('summary.records.weight', { weight: format.formatNumber(record.weight), previous: format.formatNumber(record.weight - record.delta) })
      : t('summary.records.reps', { reps: record.reps, weight: format.formatNumber(record.weight), previous: record.reps - record.delta })

    // Records of unilateral sets hold the values of the weaker side
    const recordText = record => isUnilateralRecord(record) ? `${gainText(record)} · ${t('workout.weakerSide')}` : gainText(record)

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
      completedSetsPerMuscleGroup,
      workoutVolume,
      exerciseName,
      isUnilateralRecord,
      recordText,
      deltaText,
      remove
    }
  }
})
</script>
