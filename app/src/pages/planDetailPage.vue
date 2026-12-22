<template>
  <ui-app-page
    v-if="plan"
    :title="plan.name"
    :subtitle="t('plans.exerciseCount', plan.exercises.length)"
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
    <plan-muscle-card :plan="plan" />
    <!-- New state per plan, e.g. after opening a copy -->
    <plan-overview
      :key="`overview-${plan.id}`"
      v-model:expanded-id="expandedId"
      :plan="plan"
    />
    <exercise-picker-sheet
      v-if="!plan.isSystem"
      v-model="pickerOpen"
      :title="t('plans.detail.addExercise')"
      @pick="addExercise"
      @hide="revealAdded"
    />
    <plan-name-sheet
      v-if="!plan.isSystem"
      :key="`name-${plan.id}`"
      v-model="renameOpen"
      :plan="plan"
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
    <template #floating>
      <ui-action-bar>
        <ui-action-button
          pill
          :icon="icons.action.play"
          :label="t('training.startFromPlan')"
          data-test="plan-start-workout"
          @click="startOpen = true"
        />
        <template
          v-if="!plan.isSystem"
          #action
        >
          <ui-icon-button
            :label="t('plans.detail.addExercise')"
            :icon="icons.action.add"
            data-test="plan-exercise-add"
            @click="pickerOpen = true"
          />
        </template>
      </ui-action-bar>
    </template>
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
import { computed, defineComponent, nextTick, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiActionBar, UiActionButton, UiActionMenu, UiAppPage, UiConfirmDialog, UiEmptyState, UiIconButton, icons } from '@schwarzentracker/ui-kit'
import { addPlanExercise, copyPlan, deletePlan, getPlan, setPlanFavorite } from '../plans/planStore.js'
import { lastSyncedAt } from '../offline/sync.js'
import PlanMuscleCard from '../components/plans/planMuscleCard.vue'
import PlanNameSheet from '../components/plans/planNameSheet.vue'
import PlanOverview from '../components/plans/planOverview.vue'
import ExercisePickerSheet from '../components/exercises/exercisePickerSheet.vue'
import StartWorkoutSheet from '../components/workouts/startWorkoutSheet.vue'

export default defineComponent({
  name: 'PlanDetailPage',

  components: {
    UiActionBar,
    UiActionButton,
    UiActionMenu,
    UiAppPage,
    UiConfirmDialog,
    UiEmptyState,
    UiIconButton,
    PlanMuscleCard,
    PlanNameSheet,
    PlanOverview,
    ExercisePickerSheet,
    StartWorkoutSheet
  },

  props: {
    id: { type: String, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const router = useRouter()
    // undefined while loading, null when the plan is not stored (e.g. deleted)
    const plan = ref(undefined)
    const confirmOpen = ref(false)
    const pickerOpen = ref(false)
    const startOpen = ref(false)
    const renameOpen = ref(false)

    // Plan exercise with the open card
    const expandedId = ref(null)

    let copying = false
    // Running or finished add of the open picker, null while nothing was picked
    let adding = null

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
      { key: 'rename', label: t('plans.detail.rename'), icon: icons.action.edit },
      { key: 'copy', label: t('plans.detail.copy'), icon: icons.action.copy },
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

    const selectAction = (key) => {
      if (key === 'rename') {
        renameOpen.value = true
      } else if (key === 'copy') {
        copy()
      } else {
        confirmOpen.value = true
      }
    }

    // Adds with the default targets (#19) and opens the card
    const addAndExpand = async (exercise) => {
      const planExercise = await addPlanExercise(plan.value, exercise)
      expandedId.value = planExercise.id
    }

    const addExercise = (exercise) => {
      adding = addAndExpand(exercise)
    }

    // The page scrolls again only once the picker is closed
    const revealAdded = async () => {
      if (adding) {
        await adding
        adding = null
        await nextTick()
        document.querySelector('.plan-overview-targets').scrollIntoView({ block: 'center', behavior: 'smooth' })
      }
    }

    return {
      t,
      icons,
      plan,
      confirmOpen,
      pickerOpen,
      startOpen,
      renameOpen,
      expandedId,
      menuActions,
      back,
      backToList,
      copy,
      remove,
      selectAction,
      addExercise,
      revealAdded,
      setPlanFavorite
    }
  }
})
</script>
