<template>
  <muscle-card
    :set-count="totalSets(plan)"
    :values="setsPerMuscleGroup(plan.exercises)"
    test-id="plan-muscles"
  >
    <template #badge>
      <ui-status-badge
        v-if="!plan.isSystem"
        tone="info"
        :label="t('plans.detail.own')"
        data-test="plan-kind"
      />
    </template>
  </muscle-card>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiStatusBadge } from '@schwarzentracker/ui-kit'
import { setsPerMuscleGroup } from '../../plans/planMetrics.js'
import MuscleCard from '../display/muscleCard.vue'
import { totalSets } from './planOptions.js'

export default defineComponent({
  name: 'PlanMuscleCard',

  components: { MuscleCard, UiStatusBadge },

  props: {
    plan: { type: Object, required: true }
  },

  setup () {
    const { t } = useI18n()
    return { t, setsPerMuscleGroup, totalSets }
  }
})
</script>
