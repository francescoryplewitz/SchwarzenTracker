<template>
  <stat-grid>
    <stat-tile
      :label="t('statistics.training.average')"
      :value="formatNumber(average, { decimals: 1 })"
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
    v-for="chart in charts"
    :key="chart.key"
    class="ui-mt-small"
    :title="chart.title"
    :test-id="`statistics-${chart.key}-chart`"
  >
    <bar-chart
      :bars="chart.bars"
      :unit-of="chart.unitOf"
      :aria-label="chart.title"
    />
  </ui-card>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { volumePerBucket, workoutsPerBucket } from '../../statistics/statisticsMetrics.js'
import { buckets, dayCount, isMonthly } from '../../statistics/statisticsPeriod.js'
import { periodBars } from './statisticsFormat.js'
import BarChart from '../display/barChart.vue'
import StatGrid from '../display/statGrid.vue'
import StatTile from '../display/statTile.vue'

export default defineComponent({
  name: 'StatisticsTraining',

  components: { BarChart, UiCard, StatGrid, StatTile },

  props: {
    // { from, to } of statisticsPeriod.js
    period: { type: Object, required: true },
    // At least one
    workouts: { type: Array, required: true },
    sets: { type: Array, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const { formatNumber } = useUiFormat()

    // A period below one week counts as one, one workout in one day is not seven per week
    const average = computed(() => props.workouts.length / Math.max(dayCount(props.period) / 7, 1))
    const volumePoints = computed(() => volumePerBucket(props.sets, buckets(props.period)))
    const totalVolume = computed(() => volumePoints.value.reduce((sum, point) => sum + point.value, 0))
    const charts = computed(() => {
      const unit = isMonthly(props.period) ? 'month' : 'week'
      return [
        {
          key: 'workouts',
          title: t(`statistics.training.workoutsPer.${unit}`),
          bars: periodBars(t, workoutsPerBucket(props.workouts, buckets(props.period)), props.period),
          unitOf: value => t('statistics.training.workoutUnit', value)
        },
        {
          key: 'volume',
          title: t(`statistics.training.volumePer.${unit}`),
          bars: periodBars(t, volumePoints.value, props.period),
          unitOf: () => t('statistics.kg')
        }
      ]
    })

    return { t, icons, formatNumber, average, totalVolume, charts }
  }
})
</script>
