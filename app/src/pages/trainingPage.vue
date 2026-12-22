<template>
  <ui-app-page
    :title="t('training.title')"
    :subtitle="t('training.count', history.length)"
  >
    <template
      v-if="!activeWorkout && workouts.length > 0"
      #actions
    >
      <ui-icon-button
        variant="tint"
        :icon="icons.action.play"
        :label="t('training.start')"
        data-test="training-start"
        @click="openStart(null)"
      />
    </template>
    <unsent-notice />
    <training-active-card
      v-if="activeWorkout"
      :workout="activeWorkout"
      @resume="openWorkout(activeWorkout)"
    />
    <ui-list-group
      v-else-if="quickStarts.length > 0"
      cards
      :caption="t('training.quickStart')"
      test-id="training-quick-start"
    >
      <ui-list-row
        v-for="{ plan, lastWorkout } in quickStarts"
        :key="plan.id"
        :label="plan.name"
        :description="lastUsedText(t, lastWorkout)"
        :test-id="`training-quick-${plan.id}`"
        @click="openStart(plan.id)"
      >
        <template #start>
          <muscle-figure
            :values="setsPerMuscleGroup(plan.exercises)"
            :test-id="`training-quick-${plan.id}-muscles`"
          />
        </template>
        <template #end>
          <ui-icon-button
            variant="tint"
            :icon="icons.action.play"
            :label="t('training.startPlan', { name: plan.name })"
            :data-test="`training-quick-${plan.id}-start`"
            @click.stop="openStart(plan.id)"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
    <training-history
      v-if="history.length > 0"
      :workouts="history"
      :failed-ids="failedIds"
    />
    <ui-empty-state
      v-if="loaded && workouts.length === 0"
      :title="t('training.empty.title')"
      :description="t('training.empty.description')"
      :icon="icons.tracker.workout"
      data-test="training-empty"
    >
      <template #action>
        <ui-action-button
          :icon="icons.action.play"
          :label="t('training.start')"
          data-test="training-empty-start"
          @click="openStart(null)"
        />
      </template>
    </ui-empty-state>
    <start-workout-sheet
      v-model="startOpen"
      :plan-id="startPlanId"
    />
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiAppPage, UiEmptyState, UiIconButton, UiListGroup, UiListRow, icons } from '@schwarzentracker/ui-kit'
import { failedWorkoutIds, getActiveWorkout, listWorkouts } from '../workouts/workoutStore.js'
import { WORKOUT_STATUSES } from '../workouts/workoutOptions.js'
import { setsPerMuscleGroup } from '../plans/planMetrics.js'
import { listPlans } from '../plans/planStore.js'
import { lastSyncedAt } from '../offline/sync.js'
import { failedCount } from '../outbox/unsentEntries.js'
import MuscleFigure from '../components/display/muscleFigure.vue'
import UnsentNotice from '../components/unsentNotice.vue'
import TrainingActiveCard from '../components/workouts/trainingActiveCard.vue'
import TrainingHistory from '../components/workouts/trainingHistory.vue'
import StartWorkoutSheet from '../components/workouts/startWorkoutSheet.vue'
import { lastUsedText } from '../components/workouts/trainingFormat.js'

const finishedStatuses = [WORKOUT_STATUSES.completed, WORKOUT_STATUSES.abandoned]
const quickStartCount = 3

export default defineComponent({
  name: 'TrainingPage',

  components: {
    MuscleFigure,
    UiActionButton,
    UiAppPage,
    UiEmptyState,
    UiIconButton,
    UiListGroup,
    UiListRow,
    UnsentNotice,
    TrainingActiveCard,
    TrainingHistory,
    StartWorkoutSheet
  },

  setup () {
    const { t } = useI18n()
    const router = useRouter()
    const workouts = ref([])
    const plans = ref([])
    const activeWorkout = ref(null)
    const failedIds = ref(new Set())
    const loaded = ref(false)
    const startOpen = ref(false)
    const startPlanId = ref(null)

    // The running workout is shown in its card, not in the history
    const history = computed(() => workouts.value.filter(workout => finishedStatuses.includes(workout.status)))

    // Up to three stored plans of the newest workouts, each with its newest workout
    const quickStarts = computed(() => {
      const result = new Map()
      for (const workout of workouts.value) {
        const plan = plans.value.find(item => item.id === workout.planId)
        if (plan && !result.has(plan.id) && result.size < quickStartCount) {
          result.set(plan.id, { plan, lastWorkout: workout })
        }
      }
      return [...result.values()]
    })

    // A sync brings new server data, a failed or resolved outbox entry changes the badges
    watch([lastSyncedAt, failedCount], async () => {
      workouts.value = await listWorkouts()
      activeWorkout.value = await getActiveWorkout()
      plans.value = await listPlans()
      failedIds.value = await failedWorkoutIds()
      loaded.value = true
    }, { immediate: true })

    const openStart = (planId) => {
      startPlanId.value = planId
      startOpen.value = true
    }

    const openWorkout = workout => router.push(`/training/workouts/${workout.id}`)

    return {
      t,
      icons,
      workouts,
      activeWorkout,
      failedIds,
      loaded,
      startOpen,
      startPlanId,
      history,
      quickStarts,
      openStart,
      openWorkout,
      setsPerMuscleGroup,
      lastUsedText
    }
  }
})
</script>
