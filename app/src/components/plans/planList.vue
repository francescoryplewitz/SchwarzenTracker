<template>
  <ui-list-group
    cards
    test-id="plan-list"
  >
    <ui-list-row
      v-for="plan in plans"
      :key="plan.id"
      :label="plan.name"
      :description="planSummary(t, plan)"
      :to="`/plans/${plan.id}`"
      :test-id="`plan-row-${plan.id}`"
    >
      <template #start>
        <muscle-figure
          :values="setsPerMuscleGroup(plan.exercises)"
          :test-id="`plan-row-${plan.id}-muscles`"
        />
      </template>
      <template #badge>
        <ui-status-badge
          v-if="!plan.isSystem"
          tone="info"
          :label="t('plans.own')"
          :data-test="`plan-row-${plan.id}-kind`"
        />
        <ui-status-badge
          v-if="failedIds.has(plan.id)"
          tone="negative"
          :label="t('plans.unsent')"
          :data-test="`plan-row-${plan.id}-unsent`"
        />
      </template>
      <template #end>
        <ui-icon-button
          :label="t(plan.isFavorite ? 'plans.unfavorite' : 'plans.favorite')"
          :icon="plan.isFavorite ? icons.action.favorite : icons.action.favoriteOutline"
          :active="plan.isFavorite"
          :data-test="`plan-row-${plan.id}-favorite`"
          @click.stop.prevent="setPlanFavorite(plan, !plan.isFavorite)"
        />
      </template>
    </ui-list-row>
  </ui-list-group>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiIconButton, UiListGroup, UiListRow, UiStatusBadge, icons } from '@schwarzentracker/ui-kit'
import { setPlanFavorite } from '../../plans/planStore.js'
import { setsPerMuscleGroup } from '../../plans/planMetrics.js'
import MuscleFigure from '../display/muscleFigure.vue'
import { planSummary } from './planOptions.js'

// One card per plan, like the exercise cards inside a plan: mini muscle figure, name with badges, size of the plan and
// the favorite star
export default defineComponent({
  name: 'PlanList',

  components: { MuscleFigure, UiIconButton, UiListGroup, UiListRow, UiStatusBadge },

  props: {
    plans: { type: Array, required: true },
    // Ids of the plans with a failed outbox entry of the plan or one of its exercises
    failedIds: { type: Set, required: true }
  },

  setup () {
    const { t } = useI18n()

    return { t, icons, planSummary, setsPerMuscleGroup, setPlanFavorite }
  }
})
</script>
