<template>
  <ui-card
    :title="t('statistics.muscles.mapTitle')"
    test-id="statistics-muscle-map"
  >
    <muscle-map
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
    class="ui-mt-large"
    :title="t('statistics.muscles.chart', { muscle: t(`muscleGroups.${selectedKey}`) })"
    test-id="statistics-muscle-chart"
  >
    <template #meta>
      {{ t('statistics.muscles.description') }}
    </template>
    <bar-chart
      :bars="weekBars(t, points)"
      :highlight-key="weeks.at(-1)"
      :empty-text="t('statistics.emptyChart')"
      :aria-label="t('statistics.muscles.chart', { muscle: t(`muscleGroups.${selectedKey}`) })"
    />
  </ui-card>
</template>

<script>
import { computed, defineComponent, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard } from '@schwarzentracker/ui-kit'
import { setsPerMuscleGroup, setsPerWeekOfMuscleGroup } from '../../statistics/statisticsMetrics.js'
import { muscleLabels } from '../exercises/exerciseOptions.js'
import { weekBars } from './statisticsFormat.js'
import BarChart from '../display/barChart.vue'
import MuscleMap from '../display/muscleMap.vue'

export default defineComponent({
  name: 'StatisticsMuscles',

  components: { BarChart, UiCard, MuscleMap },

  props: {
    weeks: { type: Array, required: true },
    sets: { type: Array, required: true },
    exercises: { type: Map, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const selected = ref(null)

    const counts = computed(() => setsPerMuscleGroup(props.sets, props.exercises))
    // Without a choice the muscle group with the most sets, else the chest
    const selectedKey = computed(() => selected.value ??
      Object.entries(counts.value).sort((a, b) => b[1] - a[1])[0]?.[0] ?? 'CHEST')
    const points = computed(() => setsPerWeekOfMuscleGroup(props.sets, props.exercises, selectedKey.value, props.weeks))

    return { t, selected, counts, selectedKey, points, muscleLabels, weekBars }
  }
})
</script>
