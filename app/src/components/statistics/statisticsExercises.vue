<template>
  <ui-empty-state
    v-if="ranking.length === 0"
    :title="t('statistics.emptyTitle')"
    :description="t('statistics.emptyDescription')"
    :icon="icons.tracker.exercise"
    data-test="statistics-exercises-empty"
  />
  <template v-else>
    <div class="statistics-exercises__head">
      <span data-test="statistics-exercises-count">{{ t('statistics.exercises.count', ranking.length) }}</span>
      <ui-action-button
        plain
        :icon="icons.data.sort"
        :label="t(`statistics.exercises.sort.${sort}`)"
        data-test="statistics-exercises-sort"
        @click="toggleSort"
      />
    </div>
    <exercise-carousel
      :ranking="ranking"
      :sort="sort"
      :exercise-id="selected.id"
      @update:exercise-id="$emit('update:exerciseId', $event)"
    />
    <ui-tab-pill
      v-if="modes.length > 1"
      class="ui-mt-small"
      :model-value="mode"
      :items="modeItems"
      test-id="statistics-exercise-mode"
      @update:model-value="selectedMode = $event"
    />
    <ui-card
      class="ui-mt-small"
      :title="t('statistics.exercises.chart')"
      test-id="statistics-exercise-chart"
    >
      <line-chart
        v-if="trend.length > 0"
        :points="points"
        :series="series"
        :aria-label="t('statistics.exercises.chartLabel', { name: selected.name })"
      />
      <span
        v-else
        class="statistics-exercises__empty"
        data-test="statistics-exercise-no-weight"
      >{{ t('statistics.exercises.empty') }}</span>
    </ui-card>
    <ui-list-group class="ui-mt-small">
      <ui-list-row
        :label="t('statistics.exercises.details')"
        :description="selected.notes[0]?.note"
        :icon="icons.data.note"
        chevron
        test-id="statistics-exercise-details"
        @click="$emit('open', selected.id)"
      />
    </ui-list-group>
    <p class="statistics-note">
      {{ t('statistics.exercises.description') }}
      <span
        v-if="mode === 'unilateral'"
        data-test="statistics-exercise-weaker-side"
      >{{ t('statistics.exercises.weakerSide') }}</span>
    </p>
  </template>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiCard, UiEmptyState, UiListGroup, UiListRow, UiTabPill, icons } from '@schwarzentracker/ui-kit'
import { exerciseTrend, rankedExercises, trainedModes } from '../../statistics/statisticsMetrics.js'
import { dayLabel, dayText } from './statisticsFormat.js'
import ExerciseCarousel from './exerciseCarousel.vue'
import LineChart from '../display/lineChart.vue'

export default defineComponent({
  name: 'StatisticsExercises',

  components: { ExerciseCarousel, UiActionButton, UiCard, UiEmptyState, UiListGroup, UiListRow, LineChart, UiTabPill },

  props: {
    // Chosen exercise; without sets in the period the first one of the ranking shows until the choice is back
    exerciseId: { type: String, default: null },
    // Order of the ranking: 'workouts' or 'volume'
    sort: { type: String, required: true },
    sets: { type: Array, required: true },
    // Stored exercises by id in name order
    exercises: { type: Map, required: true }
  },

  // open: to the page of the exercise
  emits: ['update:exerciseId', 'update:sort', 'open'],

  setup (props, { emit }) {
    const { t } = useI18n()

    const ranking = computed(() => rankedExercises(props.sets, props.exercises, props.sort))
    const selected = computed(() => (ranking.value.find(({ exercise }) => exercise.id === props.exerciseId) ?? ranking.value[0])?.exercise)
    // Modes in the period, latest trained first; the choice lasts while the exercise stays and the period has the mode
    const selectedMode = ref(null)
    const modes = computed(() => trainedModes(props.sets, selected.value.id).map(unilateral => (unilateral ? 'unilateral' : 'bilateral')))
    const mode = computed(() => (modes.value.includes(selectedMode.value) ? selectedMode.value : modes.value[0]))
    const modeItems = computed(() => ['bilateral', 'unilateral'].map(value => ({ value, label: t(`modes.${value}`) })))
    const trend = computed(() => exerciseTrend(props.sets, selected.value.id, mode.value === 'unilateral'))

    const points = computed(() => trend.value.map(({ date }) => ({ label: dayLabel(date), when: [dayText(date)] })))
    const series = computed(() => [
      {
        key: 'topSet',
        label: t('statistics.exercises.topSet'),
        values: trend.value.map(point => point.topSetWeight),
        units: trend.value.map(point => t('statistics.exercises.topSetUnit', { reps: point.topSetReps }))
      },
      {
        key: 'e1rm',
        label: t('statistics.exercises.e1rm'),
        muted: true,
        values: trend.value.map(point => point.e1rm),
        units: trend.value.map(() => t('statistics.kg'))
      }
    ])

    // The other order starts at its first exercise
    const toggleSort = () => {
      emit('update:sort', props.sort === 'workouts' ? 'volume' : 'workouts')
      emit('update:exerciseId', null)
    }

    watch(() => selected.value?.id, () => { selectedMode.value = null })

    return { t, icons, ranking, selected, selectedMode, modes, mode, modeItems, trend, points, series, toggleSort }
  }
})
</script>

<style lang="scss">
.statistics-exercises__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--ui-space-small);
}

.statistics-exercises__head,
.statistics-exercises__empty {
  color: var(--ui-text-muted);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}
</style>
