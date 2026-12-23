<template>
  <ui-sortable-list
    :items="plan.exercises"
    :caption="t('plans.detail.exercises', plan.exercises.length)"
    :handle-label="t('plans.order.handle')"
    :expanded-id="expandedId"
    cards
    :locked="plan.isSystem"
    :removable="!plan.isSystem"
    test-id="plan-exercises"
    @reorder="reorder"
    @remove="askRemove"
  >
    <template #default="{ item, index }">
      <exercise-card-head
        :position="index + 1"
        :name="item.exercise.name"
        :exercise="item.exercise"
        :expanded="expandedId === item.id"
        :test-id="`plan-exercise-${item.id}`"
        @toggle="$emit('update:expandedId', expandedId === item.id ? null : item.id)"
      >
        <template #badge>
          <ui-status-badge
            v-if="item.dayType !== 'BOTH'"
            tone="info"
            :label="t(`dayTypes.${item.dayType}`)"
            :data-test="`plan-exercise-${item.id}-day`"
          />
        </template>
        <template #meta>
          <template v-if="expandedId === item.id">
            {{ item.exercise.muscleGroups.map(key => t(`muscleGroups.${key}`)).join(', ') }}
          </template>
          <template v-else>
            {{ targetsSummary(t, format, item) }}
            <ui-icon
              v-if="item.notes"
              :name="icons.data.note"
              :label="t('plans.detail.note')"
              :data-test="`plan-exercise-${item.id}-note`"
            />
          </template>
        </template>
        <template #menu>
          <ui-action-menu
            v-if="expandedId === item.id"
            variant="plain"
            :label="t('plans.exercise.more')"
            :actions="menuActions(item)"
            :test-id="`plan-exercise-${item.id}-menu`"
            @select="selectAction($event, item)"
          />
        </template>
      </exercise-card-head>
    </template>
    <template #expanded="{ item }">
      <plan-overview-targets
        :plan-exercise="item"
        :editable="!plan.isSystem"
      />
    </template>
  </ui-sortable-list>
  <ui-confirm-dialog
    v-model="confirmOpen"
    :title="t('plans.exercise.removeTitle')"
    :message="t('plans.exercise.removeMessage', { name: removing?.exercise.name })"
    :confirm-label="t('plans.exercise.remove')"
    :cancel-label="t('plans.exercise.cancel')"
    :icon="icons.action.delete"
    @confirm="removePlanExercise(plan, removing)"
  />
</template>

<script>
import { defineComponent, onBeforeUnmount, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiActionMenu, UiConfirmDialog, UiIcon, UiSortableList, UiStatusBadge, icons, useUiFormat, useUiToast
} from '@schwarzentracker/ui-kit'
import { patchPlanExercise, removePlanExercise, reorderPlanExercises } from '../../plans/planStore.js'
import ExerciseCardHead from '../exercises/exerciseCardHead.vue'
import { dayTypes, targetsSummary } from './planOptions.js'
import PlanOverviewTargets from './planOverviewTargets.vue'

// Exercises of a plan as cards like in the running workout: tapping a card opens its targets, only the open card has
// the menu (training day, view, remove). The handle sorts, swiping a card to the left removes it after a confirmation.
// A system plan shows the same cards read-only. An exercise may be in a plan several times, so the cards are named by
// the id of the plan exercise.
export default defineComponent({
  name: 'PlanOverview',

  components: {
    UiActionMenu, UiConfirmDialog, UiIcon, UiSortableList, UiStatusBadge, ExerciseCardHead, PlanOverviewTargets
  },

  props: {
    plan: { type: Object, required: true },
    // Plan exercise that shows its targets, v-model:expanded-id
    expandedId: { type: String, default: null }
  },

  emits: ['update:expandedId'],

  setup (props) {
    const { t } = useI18n()
    const router = useRouter()
    const format = useUiFormat()
    const toast = useUiToast()
    const confirmOpen = ref(false)
    // Kept while the dialog closes, so its message stays
    const removing = ref(null)

    // Every drop is saved at once; "Rückgängig" sends the previous order as a new order (#23)
    const reorder = async (ids, { index }) => {
      const previous = props.plan.exercises.map(planExercise => planExercise.id)
      await reorderPlanExercises(props.plan, ids)
      toast.show({
        message: t('plans.order.moved', { name: props.plan.exercises[index].exercise.name, position: index + 1 }),
        tone: 'positive',
        actionLabel: t('plans.undo'),
        onAction: () => reorderPlanExercises(props.plan, previous)
      })
    }

    // The previous order holds only for the same exercises on this page
    watch(() => props.plan.exercises.length, toast.hide)
    onBeforeUnmount(toast.hide)

    const menuActions = planExercise => [
      ...(props.plan.isSystem
        ? []
        : dayTypes.filter(dayType => dayType !== planExercise.dayType)
          .map(dayType => ({ key: dayType, label: t(`plans.exercise.days.${dayType}`), icon: icons.tracker.day }))),
      { key: 'view', label: t('plans.exercise.view'), icon: icons.action.view },
      ...(props.plan.isSystem
        ? []
        : [{ key: 'remove', label: t('plans.exercise.remove'), icon: icons.action.delete, tone: 'negative' }])
    ]

    const askRemove = (id) => {
      removing.value = props.plan.exercises.find(planExercise => planExercise.id === id)
      confirmOpen.value = true
    }

    const selectAction = (key, planExercise) => {
      if (key === 'view') {
        router.push(`/exercises/${planExercise.exerciseId}`)
      } else if (key === 'remove') {
        askRemove(planExercise.id)
      } else {
        patchPlanExercise(planExercise, { dayType: key })
      }
    }

    return { t, icons, format, confirmOpen, removing, reorder, menuActions, askRemove, selectAction, removePlanExercise, targetsSummary }
  }
})
</script>
