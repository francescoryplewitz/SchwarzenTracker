<template>
  <ui-card
    :title="t('statistics.muscles.hint')"
    test-id="statistics-muscle-map"
  >
    <template #badge>
      <span data-test="statistics-muscle-selected">{{ muscleName }}</span>
      <span
        class="statistics-muscles__count ui-num"
        data-test="statistics-muscle-count"
      >{{ formatNumber(count) }} {{ t('statistics.setUnit', count) }}</span>
    </template>
    <muscle-map
      class="statistics-muscles__map ui-mt-small"
      :labels="muscleLabels(t)"
      :aria-label="t('statistics.muscles.map')"
      :front-label="t('statistics.muscles.front')"
      :back-label="t('statistics.muscles.backSide')"
      :values="counts"
      test-id="statistics-muscles"
      :selected="selectedKey"
      interactive
      @select="selected = $event"
    />
  </ui-card>
  <ui-card
    class="ui-mt-small"
    :title="chartTitle"
    test-id="statistics-muscle-chart"
  >
    <bar-chart
      :bars="bars"
      :unit-of="value => t('statistics.setUnit', value)"
      :aria-label="chartTitle"
    />
  </ui-card>
  <p class="statistics-note">
    {{ t('statistics.muscles.description') }}
  </p>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard, useUiFormat } from '@schwarzentracker/ui-kit'
import { setsPerBucketOfMuscleGroup, setsPerMuscleGroup } from '../../statistics/statisticsMetrics.js'
import { buckets, isMonthly } from '../../statistics/statisticsPeriod.js'
import { muscleLabels } from '../exercises/exerciseOptions.js'
import { periodBars } from './statisticsFormat.js'
import BarChart from '../display/barChart.vue'
import MuscleMap from '../display/muscleMap.vue'

export default defineComponent({
  name: 'StatisticsMuscles',

  components: { BarChart, UiCard, MuscleMap },

  props: {
    // { from, to } of statisticsPeriod.js
    period: { type: Object, required: true },
    sets: { type: Array, required: true },
    exercises: { type: Map, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const { formatNumber } = useUiFormat()
    const selected = ref(null)

    const counts = computed(() => setsPerMuscleGroup(props.sets, props.exercises))
    // Without a choice the muscle group with the most sets, else the chest
    const selectedKey = computed(() => selected.value ??
      Object.entries(counts.value).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'CHEST')
    const count = computed(() => counts.value[selectedKey.value] ?? 0)
    const muscleName = computed(() => t(`muscleGroups.${selectedKey.value}`))
    const chartTitle = computed(() => t(`statistics.muscles.setsPer.${isMonthly(props.period) ? 'month' : 'week'}`, { muscle: muscleName.value }))
    const bars = computed(() => periodBars(
      t, setsPerBucketOfMuscleGroup(props.sets, props.exercises, selectedKey.value, buckets(props.period)), props.period
    ))

    return { t, formatNumber, selected, counts, selectedKey, count, muscleName, chartTitle, bars, muscleLabels }
  }
})
</script>

<style lang="scss">
.statistics-muscles__count {
  color: var(--ui-text-muted);
}

// Lower than elsewhere, so the chart below shows without scrolling
.statistics-muscles__map .muscle-map__svg {
  width: 78px;
  height: 220px;
}

.statistics-muscles__map .muscle-map__muscle--selected path {
  stroke: var(--ui-text);
  stroke-width: 1.2;
}
</style>
