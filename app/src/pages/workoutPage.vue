<template>
  <ui-app-page
    v-if="workout && running"
    :title="workout.planName"
  >
    <template #start>
      <ui-icon-button
        :label="t('workout.back')"
        :icon="icons.navigation.back"
        data-test="workout-back"
        @click="back"
      />
    </template>
    <template #actions>
      <ui-action-button
        pill
        :label="t('workout.end')"
        data-test="workout-end"
        @click="end"
      />
    </template>
    <template #badges>
      <ui-status-badge
        v-if="workout.dayType"
        tone="info"
        :label="t(`dayTypes.${workout.dayType}`)"
        data-test="workout-day"
      />
      <ui-status-badge
        :tone="paused ? 'warning' : 'positive'"
        :label="paused ? t('workout.paused') : t('workout.running')"
        data-test="workout-status"
      />
    </template>
    <template #floating>
      <workout-timer-bar
        v-model:expanded="restOpen"
        :workout="workout"
        @toggle="togglePause"
      />
    </template>
    <workout-active
      :workout="workout"
      @abandon="abandonOpen = true"
      @resume="togglePause"
      @rest="restOpen = $event"
    />
    <ui-confirm-dialog
      v-model="abandonOpen"
      :title="t('workout.abandonTitle')"
      :message="t('workout.abandonMessage')"
      :confirm-label="t('workout.abandonConfirm')"
      :cancel-label="t('workout.continue')"
      :icon="icons.status.negative"
      test-id="workout-abandon-dialog"
      @confirm="finish(WORKOUT_STATUSES.abandoned)"
    />
    <ui-confirm-dialog
      v-model="finishOpen"
      :title="t('workout.finishTitle')"
      :message="t('workout.finishMessage', openSets(workout.sets).length)"
      :confirm-label="t('workout.finishConfirm')"
      :cancel-label="t('workout.continue')"
      :icon="icons.tracker.finish"
      tone="warning"
      test-id="workout-finish-dialog"
      @confirm="finish(WORKOUT_STATUSES.completed)"
    >
      <ui-list-group>
        <ui-list-row
          v-for="group in exerciseGroups(openSets(workout.sets))"
          :key="group.exerciseId"
          :label="setExerciseName(t, group.sets[0])"
          :description="t('workout.openSets', { numbers: group.sets.map(set => set.setNumber).join(', ') }, group.sets.length)"
          :clickable="false"
          :test-id="`workout-open-sets-${group.exerciseId}`"
        />
      </ui-list-group>
    </ui-confirm-dialog>
  </ui-app-page>
  <ui-app-page
    v-else-if="workout"
    :title="workout.planName"
  >
    <template
      v-if="!justFinished"
      #start
    >
      <ui-icon-button
        :label="t('workout.back')"
        :icon="icons.navigation.back"
        data-test="workout-back"
        @click="back"
      />
    </template>
    <template
      v-if="!justFinished"
      #actions
    >
      <ui-action-menu
        :label="t('workout.more')"
        :actions="menuActions"
        test-id="workout-menu"
        @select="deleteOpen = true"
      />
    </template>
    <workout-summary
      v-model:confirm-delete="deleteOpen"
      :workout="workout"
      :just-finished="justFinished"
      @done="toTraining"
      @deleted="toTraining"
    />
  </ui-app-page>
  <ui-app-page
    v-else-if="workout === null"
    :title="t('workout.missingTitle')"
  >
    <ui-empty-state
      :title="t('workout.missingTitle')"
      :description="t('workout.missingDescription')"
      :icon="icons.tracker.workout"
      data-test="workout-missing"
    >
      <template #action>
        <ui-action-button
          :label="t('workout.backToTraining')"
          tone="secondary"
          data-test="workout-missing-back"
          @click="toTraining"
        />
      </template>
    </ui-empty-state>
  </ui-app-page>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiActionMenu, UiAppPage, UiConfirmDialog, UiEmptyState, UiIconButton, UiListGroup, UiListRow, UiStatusBadge, icons
} from '@schwarzentracker/ui-kit'
import { clearRest } from '../workouts/restTimer.js'
import { setActivityWorkout } from '../workouts/workoutActivity.js'
import { exerciseGroups, openSets, setExerciseName } from '../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../workouts/workoutOptions.js'
import { finishWorkout, getWorkout, pauseWorkout, resumeWorkout } from '../workouts/workoutStore.js'
import WorkoutActive from '../components/workouts/workoutActive.vue'
import WorkoutSummary from '../components/workouts/workoutSummary.vue'
import WorkoutTimerBar from '../components/workouts/workoutTimerBar.vue'

// Running workout (UI-17) with day and status badges under the title and the permanent timer bar (UI-01 V1: floating
// capsule with duration and pause, its rest expanded after a checked set or warm-up), or, once completed or abandoned,
// its summary (UI-19). The page owns pause and resume (a pause ends a running rest, #31). "Beenden" with open sets asks
// first (#15), finishing and abandoning end the rest timer; right after finishing the summary shows "Fertig" instead of
// back and menu. A running workout is handed to the Live Activity, which follows it also after the page is left.
export default defineComponent({
  name: 'WorkoutPage',

  components: {
    UiActionButton,
    UiActionMenu,
    UiAppPage,
    UiConfirmDialog,
    UiEmptyState,
    UiIconButton,
    UiListGroup,
    UiListRow,
    UiStatusBadge,
    WorkoutActive,
    WorkoutSummary,
    WorkoutTimerBar
  },

  props: {
    id: { type: String, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const router = useRouter()
    // undefined while loading, null when the workout is not stored (e.g. deleted)
    const workout = ref(undefined)
    const justFinished = ref(false)
    const abandonOpen = ref(false)
    const finishOpen = ref(false)
    const deleteOpen = ref(false)
    const restOpen = ref(false)

    const running = computed(() => [WORKOUT_STATUSES.inProgress, WORKOUT_STATUSES.paused].includes(workout.value.status))
    const paused = computed(() => workout.value.status === WORKOUT_STATUSES.paused)

    watch(() => props.id, async () => {
      workout.value = await getWorkout(props.id)
      if (workout.value != null && running.value) {
        setActivityWorkout(workout.value)
      }
    }, { immediate: true })

    const menuActions = computed(() => [
      { key: 'delete', label: t('workout.delete'), icon: icons.action.delete, tone: 'negative' }
    ])

    const toTraining = () => router.replace('/training')

    // The workout keeps running
    const back = () => (router.options.history.state.back ? router.back() : toTraining())

    const togglePause = async () => {
      if (paused.value) {
        await resumeWorkout(workout.value)
        return
      }
      // A pause ends a running rest (#31)
      await pauseWorkout(workout.value)
      await clearRest()
    }

    const finish = async (status) => {
      await finishWorkout(workout.value, status)
      await clearRest()
      justFinished.value = true
    }

    const end = () => {
      if (openSets(workout.value.sets).length > 0) {
        finishOpen.value = true
        return
      }
      finish(WORKOUT_STATUSES.completed)
    }

    return {
      t,
      icons,
      workout,
      justFinished,
      abandonOpen,
      finishOpen,
      deleteOpen,
      restOpen,
      running,
      paused,
      menuActions,
      WORKOUT_STATUSES,
      back,
      togglePause,
      end,
      finish,
      toTraining,
      exerciseGroups,
      openSets,
      setExerciseName
    }
  }
})
</script>
