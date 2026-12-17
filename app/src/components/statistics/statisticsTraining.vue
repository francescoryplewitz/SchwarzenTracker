<template>
  <ui-empty-state
    v-if="workouts.length === 0"
    :title="t('statistics.training.emptyTitle')"
    :description="t('statistics.training.emptyDescription')"
    :icon="icons.tracker.workout"
    data-test="statistics-training-empty"
  />
  <template v-else>
    <stat-grid>
      <stat-tile
        :label="t('statistics.training.average')"
        :value="formatNumber(workouts.length / weeks.length, { decimals: 1 })"
        :icon="icons.navigation.calendar"
        test-id="statistics-average"
      />
      <stat-tile
        :label="t('statistics.training.workouts')"
        :value="formatNumber(workouts.length)"
        :icon="icons.tracker.workout"
        test-id="statistics-workouts"
      />
      <stat-tile
        wide
        :label="t('statistics.training.volume')"
        :value="formatNumber(totalVolume)"
        :unit="t('statistics.kg')"
        :icon="icons.tracker.weight"
        test-id="statistics-volume"
      />
    </stat-grid>
    <ui-card
      class="ui-mt-large"
      :title="t('statistics.training.workoutsChart')"
      test-id="statistics-workouts-chart"
    >
      <bar-chart
        :bars="weekBars(t, workoutPoints)"
        :highlight-key="currentWeek"
        :empty-text="t('statistics.emptyChart')"
        :aria-label="t('statistics.training.workoutsChart')"
      />
    </ui-card>
    <ui-card
      class="ui-mt-large"
      :title="t('statistics.training.volumeChart')"
      test-id="statistics-volume-chart"
    >
      <bar-chart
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
import { UiCard, UiEmptyState, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { volumePerWeek, workoutsPerWeek } from '../../statistics/statisticsMetrics.js'
import { weekBars } from './statisticsFormat.js'
import BarChart from '../display/barChart.vue'
import StatGrid from '../display/statGrid.vue'
import StatTile from '../display/statTile.vue'

export default defineComponent({
  name: 'StatisticsTraining',

  components: { BarChart, UiCard, UiEmptyState, StatGrid, StatTile },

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
