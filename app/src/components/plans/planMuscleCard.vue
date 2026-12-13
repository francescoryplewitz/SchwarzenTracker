<template>
  <ui-card
    :title="t('plans.detail.totalSets', setCount)"
    test-id="plan-muscles"
  >
    <template #badge>
      <ui-status-badge
        :tone="plan.isSystem ? 'neutral' : 'info'"
        :label="t(plan.isSystem ? 'plans.detail.system' : 'plans.detail.own')"
        data-test="plan-kind"
      />
    </template>
    <ui-muscle-map
      :labels="muscleLabels(t)"
      :aria-label="t('plans.detail.muscleMap')"
      :front-label="t('plans.detail.front')"
      :back-label="t('plans.detail.backSide')"
      :values="setsPerMuscleGroup(plan.exercises)"
      show-legend
      legend="bars"
      :legend-title="t('plans.detail.setsPerMuscle')"
      :legend-unit-label="t('plans.detail.setsUnit')"
      :untrained-label="t('plans.detail.untrained')"
      test-id="plan-muscle-map"
    />
  </ui-card>
</template>

<script>
import { computed, defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard, UiMuscleMap, UiStatusBadge } from '@schwarzentracker/ui-kit'
import { setsPerMuscleGroup } from '../../plans/planMetrics.js'
import { muscleLabels } from '../exercises/exerciseOptions.js'
import { totalSets } from './planOptions.js'

export default defineComponent({
  name: 'PlanMuscleCard',

  components: { UiCard, UiMuscleMap, UiStatusBadge },

  props: {
    plan: { type: Object, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const setCount = computed(() => totalSets(props.plan))

    return { t, setCount, muscleLabels, setsPerMuscleGroup }
  }
})
</script>
