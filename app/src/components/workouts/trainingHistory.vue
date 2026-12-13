<template>
  <section data-test="training-history">
    <div class="ui-eyebrow q-mt-lg q-mb-sm">
      {{ t('training.history.title') }}
    </div>
    <div class="row q-gutter-sm q-mb-md">
      <ui-choice-chip
        v-for="option in filterOptions"
        :key="option.key"
        :label="t(`training.history.${option.key}`)"
        :selected="filter === option.key"
        :data-test="`training-filter-${option.key}`"
        @update:selected="filter = option.key"
      />
    </div>
    <ui-list-group
      v-for="group in groups"
      :key="group.key"
      :caption="group.caption"
      :test-id="`training-group-${group.key}`"
    >
      <ui-list-row
        v-for="workout in group.workouts"
        :key="workout.id"
        :label="workout.planName"
        :icon="completed(workout) ? icons.status.positive : icons.status.negative"
        :icon-tone="completed(workout) ? 'positive' : 'negative'"
        :description="description(workout)"
        :to="`/training/workouts/${workout.id}`"
        chevron
        :test-id="`training-row-${workout.id}`"
      >
        <template #badge>
          <ui-status-badge
            v-if="workout.dayType"
            tone="info"
            :dot="false"
            :label="t(`dayTypes.${workout.dayType}`)"
            :data-test="`training-row-${workout.id}-day`"
          />
          <ui-status-badge
            v-if="!completed(workout)"
            tone="negative"
            :dot="false"
            :label="t('training.history.abandoned')"
            :data-test="`training-row-${workout.id}-abandoned`"
          />
          <ui-status-badge
            v-if="failedIds.has(workout.id)"
            tone="negative"
            :label="t('training.history.unsent')"
            :data-test="`training-row-${workout.id}-unsent`"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
    <ui-empty-state
      v-if="groups.length === 0"
      :title="t('training.history.noResultsTitle')"
      :description="t('training.history.noResultsDescription')"
      :icon="icons.navigation.history"
      data-test="training-no-results"
    />
  </section>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiChoiceChip, UiEmptyState, UiListGroup, UiListRow, UiStatusBadge, icons } from '@schwarzentracker/ui-kit'
import { workoutDurationMs } from '../../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import { dayText, historyGroups, shortDurationText } from './trainingFormat.js'

const filterOptions = [
  { key: 'all', status: null },
  { key: 'completed', status: WORKOUT_STATUSES.completed },
  { key: 'abandoned', status: WORKOUT_STATUSES.abandoned }
]

export default defineComponent({
  name: 'TrainingHistory',

  components: { UiChoiceChip, UiEmptyState, UiListGroup, UiListRow, UiStatusBadge },

  props: {
    // Completed and abandoned workouts of listWorkouts, newest first
    workouts: { type: Array, required: true },
    // Ids of the workouts with a failed outbox entry of the workout or one of its sets
    failedIds: { type: Set, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const filter = ref('all')

    const groups = computed(() => {
      const { status } = filterOptions.find(option => option.key === filter.value)
      const shown = props.workouts.filter(workout => status == null || workout.status === status)
      return historyGroups(t, shown, Date.now())
    })

    const completed = workout => workout.status === WORKOUT_STATUSES.completed

    // "Gestern · 1:04 h · 18/18 Sätze"
    const description = workout => [
      dayText(t, workout.startedAt, Date.now()),
      shortDurationText(t, workoutDurationMs(workout)),
      t('training.history.sets', { done: workout.setsDone, total: workout.setsTotal })
    ].join(' · ')

    return { t, icons, filterOptions, filter, groups, completed, description }
  }
})
</script>
