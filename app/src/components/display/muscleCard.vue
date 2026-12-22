<template>
  <ui-card
    :title="t('plans.detail.totalSets', setCount)"
    :test-id="testId"
  >
    <template
      v-if="$slots.badge"
      #badge
    >
      <slot name="badge" />
    </template>
    <template
      v-if="$slots.meta"
      #meta
    >
      <slot name="meta" />
    </template>
    <muscle-map
      :labels="muscleLabels(t)"
      :aria-label="t('plans.detail.muscleMap')"
      :front-label="t('plans.detail.front')"
      :back-label="t('plans.detail.backSide')"
      :values="values"
      show-legend
      legend="bars"
      :legend-title="t('plans.detail.setsPerMuscle')"
      :legend-unit-label="t('plans.detail.setsUnit')"
      :untrained-label="t('plans.detail.untrained')"
      :test-id="`${testId}-map`"
    />
  </ui-card>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiCard } from '@schwarzentracker/ui-kit'
import { muscleLabels } from '../exercises/exerciseOptions.js'
import MuscleMap from './muscleMap.vue'

// Muscle graphic on top of a plan and of a finished workout: number of sets, both figures and the sets per muscle group
export default defineComponent({
  name: 'MuscleCard',

  components: { MuscleMap, UiCard },

  props: {
    setCount: { type: Number, required: true },
    // Muscle group → number of sets
    values: { type: Object, required: true },
    testId: { type: String, required: true }
  },

  setup () {
    const { t } = useI18n()
    return { t, muscleLabels }
  }
})
</script>
