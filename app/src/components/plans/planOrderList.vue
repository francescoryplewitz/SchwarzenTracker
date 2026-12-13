<template>
  <ui-sortable-list
    :items="plan.exercises"
    :handle-label="t('plans.order.handle')"
    :caption="t('plans.order.caption', plan.exercises.length)"
    test-id="plan-order"
    @reorder="reorder"
  >
    <template #default="{ item, index }">
      <ui-list-row
        :number="index + 1"
        :label="item.exercise.name"
        :clickable="false"
        :test-id="`plan-order-row-${item.id}`"
      >
        <template #badge>
          <ui-status-badge
            v-if="item.dayType !== 'BOTH'"
            tone="info"
            :dot="false"
            :label="t(`dayTypes.${item.dayType}`)"
          />
        </template>
      </ui-list-row>
    </template>
  </ui-sortable-list>
</template>

<script>
import { defineComponent, onBeforeUnmount } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiListRow, UiSortableList, UiStatusBadge, icons, useUiToast } from '@schwarzentracker/ui-kit'
import { reorderPlanExercises } from '../../plans/planStore.js'

export default defineComponent({
  name: 'PlanOrderList',

  components: { UiListRow, UiSortableList, UiStatusBadge },

  props: {
    plan: { type: Object, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const toast = useUiToast()

    // Every drop is saved at once; "Rückgängig" sends the previous order as a new order (#23)
    const reorder = async (ids, { index }) => {
      const previous = props.plan.exercises.map(planExercise => planExercise.id)
      await reorderPlanExercises(props.plan, ids)
      toast.show({
        message: t('plans.order.moved', { name: props.plan.exercises[index].exercise.name, position: index + 1 }),
        icon: icons.status.positive,
        actionLabel: t('plans.undo'),
        onAction: () => reorderPlanExercises(props.plan, previous)
      })
    }

    // "Rückgängig" works only in the sort mode (O-5): leaving it closes the toast
    onBeforeUnmount(toast.hide)

    return { t, reorder }
  }
})
</script>
