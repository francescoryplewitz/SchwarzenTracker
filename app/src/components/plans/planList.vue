<template>
  <ui-list-group test-id="plan-list">
    <ui-list-row
      v-for="plan in plans"
      :key="plan.id"
      :label="plan.name"
      :description="planSummary(t, plan)"
      :to="`/plans/${plan.id}`"
      :test-id="`plan-row-${plan.id}`"
    >
      <template #badge>
        <ui-status-badge
          :tone="plan.isSystem ? 'neutral' : 'info'"
          :dot="false"
          :label="t(plan.isSystem ? 'plans.system' : 'plans.own')"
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
import { planSummary } from './planOptions.js'

export default defineComponent({
  name: 'PlanList',

  components: { UiIconButton, UiListGroup, UiListRow, UiStatusBadge },

  props: {
    plans: { type: Array, required: true },
    // Ids of the plans with a failed outbox entry of the plan or one of its exercises
    failedIds: { type: Set, required: true }
  },

  setup () {
    const { t } = useI18n()

    return { t, icons, planSummary, setPlanFavorite }
  }
})
</script>
