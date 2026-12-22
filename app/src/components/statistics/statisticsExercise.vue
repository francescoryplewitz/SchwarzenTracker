<template>
  <ui-empty-state
    v-if="options.length === 0"
    :title="t('statistics.exercises.emptyTitle')"
    :description="t('statistics.exercises.emptyDescription')"
    :icon="icons.tracker.exercise"
    data-test="statistics-exercise-empty"
  />
  <template v-else>
    <ui-list-group>
      <ui-select-field
        :model-value="selectedId"
        appearance="row"
        searchable
        :icon="icons.tracker.exercise"
        :label="t('statistics.exercises.exercise')"
        :options="options"
        :sheet-title="t('statistics.exercises.exercise')"
        :search-placeholder="t('statistics.exercises.search')"
        :close-label="t('statistics.exercises.close')"
        :empty-text="t('statistics.exercises.noOptions')"
        test-id="statistics-exercise"
        @update:model-value="$emit('update:exerciseId', $event)"
      />
    </ui-list-group>
    <ui-tab-pill
      v-if="modes.length > 1"
      class="ui-mt-large"
      :model-value="mode"
      :items="modeItems"
      test-id="statistics-exercise-mode"
      @update:model-value="selectedMode = $event"
    />
    <ui-card
      class="ui-mt-large"
      :title="t('statistics.exercises.chart')"
      test-id="statistics-exercise-chart"
    >
      <template #meta>
        {{ t('statistics.exercises.description') }}
        <span
          v-if="mode === 'unilateral'"
          data-test="statistics-exercise-weaker-side"
        >{{ t('statistics.exercises.weakerSide') }}</span>
      </template>
      <line-chart
        v-model:selected-index="selectedIndex"
        :series="series"
        :x-labels="trend.map(point => dayLabel(point.date))"
        :y-unit="t('statistics.kg')"
        :value-formatter="value => formatNumber(value, { decimals: 1 })"
        :empty-text="t('statistics.exercises.empty')"
        :aria-label="t('statistics.exercises.chartLabel', { name: exercises.get(selectedId).name })"
      />
    </ui-card>
  </template>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard, UiEmptyState, UiListGroup, UiSelectField, UiTabPill, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { exerciseTrend, trainedModes } from '../../statistics/statisticsMetrics.js'
import { dayLabel } from './statisticsFormat.js'
import LineChart from '../display/lineChart.vue'

export default defineComponent({
  name: 'StatisticsExercise',

  components: { UiCard, UiEmptyState, LineChart, UiListGroup, UiSelectField, UiTabPill },

  props: {
    exerciseId: { type: String, default: null },
    sets: { type: Array, required: true },
    // Stored exercises by id in name order
    exercises: { type: Map, required: true },
    // Exercises with a completed set, latest trained first
    trainedIds: { type: Array, required: true }
  },

  emits: ['update:exerciseId'],

  setup (props) {
    const { t } = useI18n()
    const { formatNumber } = useUiFormat()
    const selectedIndex = ref(null)

    // Every stored exercise with history; exercises that are no longer stored have no name to pick
    const options = computed(() => [...props.exercises.values()]
      .filter(exercise => props.trainedIds.includes(exercise.id))
      .map(exercise => ({ value: exercise.id, label: exercise.name })))
    const selectedId = computed(() => (options.value.some(option => option.value === props.exerciseId)
      ? props.exerciseId
      : props.trainedIds.find(id => props.exercises.has(id))))
    // Modes in the period, latest trained first; the choice lasts while the exercise stays and the period has the mode
    const selectedMode = ref(null)
    const modes = computed(() => trainedModes(props.sets, selectedId.value).map(unilateral => (unilateral ? 'unilateral' : 'bilateral')))
    const mode = computed(() => (modes.value.includes(selectedMode.value) ? selectedMode.value : modes.value[0]))
    const modeItems = computed(() => ['bilateral', 'unilateral'].map(value => ({ value, label: t(`modes.${value}`) })))
    const trend = computed(() => exerciseTrend(props.sets, selectedId.value, mode.value === 'unilateral'))

    const series = computed(() => [
      { key: 'topSet', label: t('statistics.exercises.topSet'), style: 'solid', points: trend.value.map((point, x) => ({ x, y: point.topSetWeight })) },
      { key: 'e1rm', label: t('statistics.exercises.e1rm'), style: 'dashed', points: trend.value.map((point, x) => ({ x, y: point.e1rm })) }
    ])

    watch(selectedId, () => { selectedMode.value = null })
    // A new trend has other points
    watch(trend, () => { selectedIndex.value = null })

    return { t, icons, formatNumber, selectedIndex, options, selectedId, selectedMode, modes, mode, modeItems, trend, series, dayLabel }
  }
})
</script>
