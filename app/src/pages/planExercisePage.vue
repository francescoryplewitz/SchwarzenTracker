<template>
  <ui-app-page
    v-if="planExercise"
    :title="planExercise.exercise.name"
    :subtitle="subtitle"
  >
    <template #start>
      <ui-icon-button
        variant="glass"
        :label="t('plans.detail.back')"
        :icon="icons.navigation.back"
        data-test="plan-exercise-back"
        @click="back"
      />
    </template>
    <plan-exercise-targets
      :plan-exercise="planExercise"
      :editable="!plan.isSystem"
    />
    <ui-text-input
      v-if="!plan.isSystem"
      v-bind="fieldPatch.bind('notes')"
      :label="t('plans.exercise.note')"
      autogrow
      test-id="plan-exercise-note"
    />
    <ui-list-group
      v-else-if="planExercise.notes"
      :caption="t('plans.exercise.note')"
    >
      <ui-list-row
        :label="planExercise.notes"
        :icon="icons.data.note"
        :clickable="false"
        test-id="plan-exercise-note"
      />
    </ui-list-group>
    <ui-list-group>
      <ui-list-row
        :label="t('plans.exercise.view')"
        :icon="icons.action.view"
        chevron
        :to="`/exercises/${planExercise.exerciseId}`"
        test-id="plan-exercise-view"
      />
      <ui-list-row
        v-if="!plan.isSystem"
        :label="t('plans.exercise.remove')"
        :icon="icons.action.delete"
        tone="negative"
        test-id="plan-exercise-remove"
        @click="confirmOpen = true"
      />
    </ui-list-group>
    <ui-confirm-dialog
      v-model="confirmOpen"
      :title="t('plans.exercise.removeTitle')"
      :message="t('plans.exercise.removeMessage', { name: planExercise.exercise.name })"
      :confirm-label="t('plans.exercise.remove')"
      :cancel-label="t('plans.exercise.cancel')"
      :icon="icons.action.delete"
      @confirm="remove"
    />
  </ui-app-page>
  <ui-app-page
    v-else-if="planExercise === null"
    :title="t('plans.title')"
  >
    <ui-empty-state
      :title="t('plans.exercise.missingTitle')"
      :description="t('plans.exercise.missingDescription')"
      :icon="icons.tracker.exercise"
      data-test="plan-exercise-missing"
    >
      <template #action>
        <ui-action-button
          :label="t('plans.exercise.backToPlan')"
          tone="secondary"
          data-test="plan-exercise-missing-back"
          @click="backToPlan"
        />
      </template>
    </ui-empty-state>
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { onBeforeRouteLeave, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiAppPage, UiConfirmDialog, UiEmptyState, UiIconButton, UiListGroup, UiListRow, UiTextInput, icons,
  useDirtyGuard, useFieldPatch
} from '@schwarzentracker/ui-kit'
import { getPlan, patchPlanExercise, removePlanExercise } from '../plans/planStore.js'
import { lastSyncedAt } from '../offline/sync.js'
import PlanExerciseTargets from '../components/plans/planExerciseTargets.vue'

export default defineComponent({
  name: 'PlanExercisePage',

  components: {
    UiActionButton,
    UiAppPage,
    UiConfirmDialog,
    UiEmptyState,
    UiIconButton,
    UiListGroup,
    UiListRow,
    UiTextInput,
    PlanExerciseTargets
  },

  props: {
    planId: { type: String, required: true },
    planExerciseId: { type: String, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const router = useRouter()
    const plan = ref(null)
    // undefined while loading, null when the plan exercise is not stored (e.g. removed)
    const planExercise = ref(undefined)
    const confirmOpen = ref(false)

    const load = async () => {
      plan.value = await getPlan(props.planId)
      planExercise.value = plan.value?.exercises.find(({ id }) => id === props.planExerciseId) ?? null
    }

    load()
    // A sync only fills a page opened before the first pull; a shown record stays (the device wins)
    watch(lastSyncedAt, () => {
      if (planExercise.value == null) {
        load()
      }
    })

    const fieldPatch = useFieldPatch({
      model: planExercise,
      patch: payload => patchPlanExercise(planExercise.value, payload),
      errorText: () => t('errors.generic')
    })
    const dirtyGuard = useDirtyGuard({ fieldPatch })
    onBeforeRouteLeave(() => dirtyGuard.commitBeforeLeave())

    const subtitle = computed(() => [
      plan.value.name,
      ...planExercise.value.exercise.muscleGroups.map(key => t(`muscleGroups.${key}`))
    ].join(' · '))

    // Replace keeps the removed plan exercise out of the history
    const backToPlan = () => router.replace(`/plans/${props.planId}`)

    const back = () => (router.options.history.state.back ? router.back() : backToPlan())

    const remove = async () => {
      await removePlanExercise(planExercise.value)
      back()
    }

    return { t, icons, plan, planExercise, confirmOpen, fieldPatch, subtitle, back, backToPlan, remove }
  }
})
</script>
