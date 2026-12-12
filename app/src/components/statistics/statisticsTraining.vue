<template>
  <ui-empty-state
    v-if="workouts.length === 0"
    :title="t('statistics.training.emptyTitle')"
    :description="t('statistics.training.emptyDescription')"
    :icon="icons.tracker.workout"
    data-test="statistics-training-empty"
  />
  <template v-else>
    <ui-stat-grid>
      <ui-stat-tile
        :label="t('statistics.training.average')"
        :value="formatNumber(workouts.length / weeks.length, { decimals: 1 })"
        :icon="icons.navigation.calendar"
        test-id="statistics-average"
      />
      <ui-stat-tile
        :label="t('statistics.training.workouts')"
        :value="formatNumber(workouts.length)"
        :icon="icons.tracker.workout"
        test-id="statistics-workouts"
      />
      <ui-stat-tile
        wide
        :label="t('statistics.training.volume')"
        :value="formatNumber(totalVolume)"
        :unit="t('statistics.kg')"
        :icon="icons.tracker.weight"
        test-id="statistics-volume"
      />
    </ui-stat-grid>
    <ui-card
      class="q-mt-md"
      :title="t('statistics.training.workoutsChart')"
      test-id="statistics-workouts-chart"
    >
      <ui-bar-chart
        :bars="weekBars(t, workoutPoints)"
        :highlight-key="currentWeek"
        :empty-text="t('statistics.emptyChart')"
        :aria-label="t('statistics.training.workoutsChart')"
      />
    </ui-card>
    <ui-card
      class="q-mt-md"
      :title="t('statistics.training.volumeChart')"
      test-id="statistics-volume-chart"
    >
      <ui-bar-chart
        :bars="weekBars(t, volumePoints)"
        :highlight-key="currentWeek"
        :empty-text="t('statistics.emptyChart')"
        :aria-label="t('statistics.training.volumeChart')"
      />
    </ui-card>
  </template>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiBarChart, UiCard, UiEmptyState, UiStatGrid, UiStatTile, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { volumePerWeek, workoutsPerWeek } from '../../statistics/statisticsMetrics.js'
import { weekBars } from './statisticsFormat.js'

export default defineComponent({
  name: 'StatisticsTraining',

  components: { UiBarChart, UiCard, UiEmptyState, UiStatGrid, UiStatTile },

  props: {
    // Local Mondays of the range, the last one is the current week
    weeks: { type: Array, required: true },
    workouts: { type: Array, required: true },
    sets: { type: Array, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const { formatNumber } = useUiFormat()

    const workoutPoints = computed(() => workoutsPerWeek(props.workouts, props.weeks))
    const volumePoints = computed(() => volumePerWeek(props.sets, props.weeks))
    const totalVolume = computed(() => volumePoints.value.reduce((sum, point) => sum + point.value, 0))
    const currentWeek = computed(() => props.weeks.at(-1))

    return { t, icons, formatNumber, workoutPoints, volumePoints, totalVolume, currentWeek, weekBars }
  }
})
</script>
