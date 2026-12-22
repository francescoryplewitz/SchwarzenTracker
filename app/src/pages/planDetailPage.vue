<template>
  <ui-app-page
    v-if="plan && sorting && !plan.isSystem"
    :title="t('plans.order.title')"
    :subtitle="plan.name"
  >
    <!-- An empty start keeps the edge swipe from opening the menu: the sort mode ends only with "Fertig" -->
    <template #start />
    <template #actions>
      <ui-action-button
        pill
        :label="t('plans.done')"
        data-test="plan-order-done"
        @click="endSorting"
      />
    </template>
    <plan-order-list :plan="plan" />
  </ui-app-page>
  <ui-app-page
    v-else-if="plan"
    :title="plan.name"
    :subtitle="planOverview(t, plan)"
  >
    <template #start>
      <ui-icon-button
        :label="t('plans.detail.back')"
        :icon="icons.navigation.back"
        data-test="plan-back"
        @click="back"
      />
    </template>
    <template #actions>
      <ui-icon-button
        :label="t(plan.isFavorite ? 'plans.unfavorite' : 'plans.favorite')"
        :icon="plan.isFavorite ? icons.action.favorite : icons.action.favoriteOutline"
        :active="plan.isFavorite"
        data-test="plan-favorite"
        @click="setPlanFavorite(plan, !plan.isFavorite)"
      />
      <ui-icon-button
        v-if="plan.isSystem"
        :label="t('plans.detail.copySystem')"
        :icon="icons.action.copy"
        data-test="plan-copy"
        @click="copy"
      />
      <ui-action-menu
        v-else
        :label="t('plans.detail.more')"
        :actions="menuActions"
        test-id="plan-menu"
        @select="selectAction"
      />
    </template>
    <ui-action-button
      block
      :icon="icons.action.play"
      :label="t('training.startFromPlan')"
      data-test="plan-start-workout"
      @click="startOpen = true"
    />
    <plan-muscle-card :plan="plan" />
    <!-- New field states per plan, e.g. after opening a copy -->
    <plan-general
      :key="`general-${plan.id}`"
      :plan="plan"
    />
    <plan-exercise-list
      :plan="plan"
      @add="pickerOpen = true"
    />
    <exercise-picker-sheet
      v-if="!plan.isSystem"
      v-model="pickerOpen"
      :title="t('plans.detail.addExercise')"
      @pick="addExercise"
    />
    <start-workout-sheet
      v-model="startOpen"
      :plan-id="plan.id"
    />
    <ui-confirm-dialog
      v-model="confirmOpen"
      :title="t('plans.detail.deleteTitle')"
      :message="t('plans.detail.deleteMessage', { name: plan.name })"
      :confirm-label="t('plans.detail.delete')"
      :cancel-label="t('plans.detail.cancel')"
      :icon="icons.action.delete"
      @confirm="remove"
    />
  </ui-app-page>
  <ui-app-page
    v-else-if="plan === null"
    :title="t('plans.title')"
  >
    <ui-empty-state
      :title="t('plans.detail.missingTitle')"
      :description="t('plans.detail.missingDescription')"
      :icon="icons.navigation.plans"
      data-test="plan-missing"
    >
      <template #action>
        <ui-action-button
          :label="t('plans.detail.backToList')"
          tone="secondary"
          data-test="plan-missing-back"
          @click="backToList"
        />
      </template>
    </ui-empty-state>
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiActionMenu, UiAppPage, UiConfirmDialog, UiEmptyState, UiIconButton, icons } from '@schwarzentracker/ui-kit'
import { addPlanExercise, copyPlan, deletePlan, getPlan, setPlanFavorite } from '../plans/planStore.js'
import { lastSyncedAt } from '../offline/sync.js'
import PlanMuscleCard from '../components/plans/planMuscleCard.vue'
import PlanGeneral from '../components/plans/planGeneral.vue'
import PlanExerciseList from '../components/plans/planExerciseList.vue'
import ExercisePickerSheet from '../components/exercises/exercisePickerSheet.vue'
import PlanOrderList from '../components/plans/planOrderList.vue'
import { planOverview } from '../components/plans/planOptions.js'
import StartWorkoutSheet from '../components/workouts/startWorkoutSheet.vue'

export default defineComponent({
  name: 'PlanDetailPage',

  components: {
    UiActionButton,
    UiActionMenu,
    UiAppPage,
    UiConfirmDialog,
    UiEmptyState,
    UiIconButton,
    PlanMuscleCard,
    PlanGeneral,
    PlanExerciseList,
    ExercisePickerSheet,
    PlanOrderList,
    StartWorkoutSheet
  },

  props: {
    id: { type: String, required: true },
    // Sort mode (UI-13): own route, so the frame hides the nav pill
    sorting: { type: Boolean, default: false }
  },

  setup (props) {
    const { t } = useI18n()
    const router = useRouter()
    // undefined while loading, null when the plan is not stored (e.g. deleted)
    const plan = ref(undefined)
    const confirmOpen = ref(false)
    const pickerOpen = ref(false)
    const startOpen = ref(false)

    let copying = false

    const load = async () => {
      plan.value = await getPlan(props.id)
    }

    // The copy opens on the same page
    watch(() => props.id, load, { immediate: true })
    // A sync only fills a page opened before the first pull; a shown plan stays (the device wins)
    watch(lastSyncedAt, () => {
      if (plan.value == null) {
        load()
      }
    })

    const menuActions = computed(() => [
      { key: 'copy', label: t('plans.detail.copy'), icon: icons.action.copy },
      { key: 'sort', label: t('plans.detail.sort'), icon: icons.action.reorder },
      { key: 'delete', label: t('plans.detail.delete'), icon: icons.action.delete, tone: 'negative' }
    ])

    // Replace keeps the deleted or missing plan out of the history
    const backToList = () => router.replace('/plans')

    const back = () => (router.options.history.state.back ? router.back() : backToList())

    // Replace, so "back" from the copy does not return to the original
    const copy = async () => {
      if (copying) {
        return
      }
      copying = true
      const created = await copyPlan(plan.value, t('plans.detail.copyName', { name: plan.value.name }))
      copying = false
      router.replace(`/plans/${created.id}`)
    }

    const remove = async () => {
      await deletePlan(plan.value)
      backToList()
    }

    // The sort mode replaces the detail in the history and back again, so "back" leaves the plan
    const startSorting = () => router.replace(`/plans/${props.id}/order`)
    const endSorting = () => router.replace(`/plans/${props.id}`)

    const selectAction = (key) => {
      if (key === 'copy') {
        copy()
      } else if (key === 'sort') {
        startSorting()
      } else {
        confirmOpen.value = true
      }
    }

    // Adds with the default targets (#19) and opens the plan exercise
    const addExercise = async (exercise) => {
      const planExercise = await addPlanExercise(plan.value, exercise)
      router.push(`/plans/${props.id}/exercises/${planExercise.id}`)
    }

    return {
      t,
      icons,
      plan,
      confirmOpen,
      pickerOpen,
      startOpen,
      menuActions,
      planOverview,
      back,
      backToList,
      copy,
      remove,
      endSorting,
      selectAction,
      addExercise,
      setPlanFavorite
    }
  }
})
</script>
