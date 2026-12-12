<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('training.startSheet.title')"
    :close-label="t('training.startSheet.close')"
    test-id="start-workout-sheet"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <!-- At most one running workout (#8): it is resumed instead of starting another one -->
    <ui-notice-banner
      v-if="activeWorkout"
      tone="info"
      :title="t('training.startSheet.runningTitle')"
      :description="t('training.startSheet.runningDescription', { name: activeWorkout.planName })"
      data-test="start-workout-running"
    />
    <template v-else-if="loaded">
      <ui-list-group
        :caption="t('training.startSheet.plans')"
        test-id="start-workout-plans"
      >
        <ui-list-row
          v-for="plan in sortedPlans"
          :key="plan.id"
          :label="plan.name"
          :icon="plan.isFavorite ? icons.action.favorite : icons.navigation.plans"
          :selected="selectedPlan === plan"
          :test-id="`start-workout-plan-${plan.id}`"
          @click="selectPlan(plan)"
        >
          <template #badge>
            <ui-status-badge
              :tone="plan.isSystem ? 'neutral' : 'info'"
              :dot="false"
              :label="t(plan.isSystem ? 'plans.system' : 'plans.own')"
            />
          </template>
        </ui-list-row>
      </ui-list-group>
      <section
        v-if="suggestedDay"
        class="q-mt-md"
        data-test="start-workout-days"
      >
        <div class="ui-eyebrow q-mb-sm">
          {{ t('training.startSheet.day') }}
        </div>
        <div class="row q-gutter-sm">
          <ui-choice-chip
            v-for="day in days"
            :key="day"
            :label="day === suggestedDay ? t('training.startSheet.suggested', { day: t(`dayTypes.${day}`) }) : t(`dayTypes.${day}`)"
            :selected="dayType === day"
            :data-test="`start-workout-day-${day}`"
            @update:selected="dayType = day"
          />
        </div>
        <p
          v-if="lastWorkout"
          class="q-mt-sm q-mb-none"
          data-test="start-workout-last"
        >
          {{ lastUsedText(t, lastWorkout) }}
        </p>
      </section>
    </template>
    <template #footer>
      <ui-action-button
        v-if="activeWorkout"
        block
        :icon="icons.action.play"
        :label="t('training.startSheet.resume')"
        data-test="start-workout-resume"
        @click="openWorkout(activeWorkout)"
      />
      <ui-action-button
        v-else
        block
        :icon="icons.action.play"
        :label="t('training.startSheet.submit')"
        :disable="selectedPlan == null"
        :loading="starting"
        data-test="start-workout-submit"
        @click="start"
      />
    </template>
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiActionButton, UiChoiceChip, UiListGroup, UiListRow, UiNoticeBanner, UiSheet, UiStatusBadge, icons
} from '@schwarzentracker/ui-kit'
import { listPlans } from '../../plans/planStore.js'
import { getActiveWorkout, lastCompletedWorkoutOfPlan, startWorkout } from '../../workouts/workoutStore.js'
import { suggestedDayType } from '../../workouts/workoutMetrics.js'
import { lastUsedText } from './trainingFormat.js'

const days = ['A', 'B']

// Favorites first, then own plans, then system plans; listPlans already sorts by name
const planRank = plan => (plan.isFavorite ? 0 : plan.isSystem ? 2 : 1)

export default defineComponent({
  name: 'StartWorkoutSheet',

  components: { UiActionButton, UiChoiceChip, UiListGroup, UiListRow, UiNoticeBanner, UiSheet, UiStatusBadge },

  props: {
    modelValue: { type: Boolean, default: false },
    // Plan selected when the sheet opens, e.g. from the plan detail
    planId: { type: String, default: null }
  },

  emits: ['update:modelValue'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const router = useRouter()
    const plans = ref([])
    const activeWorkout = ref(null)
    const loaded = ref(false)
    const selectedPlan = ref(null)
    const lastWorkout = ref(null)
    const dayType = ref(null)
    const starting = ref(false)

    const sortedPlans = computed(() => [...plans.value].sort((a, b) => planRank(a) - planRank(b)))
    const suggestedDay = computed(() => selectedPlan.value && suggestedDayType(selectedPlan.value.exercises, lastWorkout.value))

    // Day suggestion (#18): opposite of the last completed workout of the plan, only for plans with split days
    const selectPlan = async (plan) => {
      selectedPlan.value = plan
      lastWorkout.value = await lastCompletedWorkoutOfPlan(plan.id)
      dayType.value = suggestedDay.value
    }

    const load = async () => {
      loaded.value = false
      selectedPlan.value = null
      activeWorkout.value = await getActiveWorkout()
      plans.value = await listPlans()
      const preselected = plans.value.find(plan => plan.id === props.planId)
      if (preselected) {
        await selectPlan(preselected)
      }
      loaded.value = true
    }

    watch(() => props.modelValue, (open) => {
      if (open) {
        load()
      }
    }, { immediate: true })

    const openWorkout = (workout) => {
      emit('update:modelValue', false)
      router.push(`/training/workouts/${workout.id}`)
    }

    const start = async () => {
      if (starting.value) {
        return
      }
      starting.value = true
      const workout = await startWorkout(selectedPlan.value, dayType.value)
      starting.value = false
      openWorkout(workout)
    }

    return {
      t,
      icons,
      days,
      activeWorkout,
      loaded,
      sortedPlans,
      selectedPlan,
      lastWorkout,
      dayType,
      suggestedDay,
      starting,
      selectPlan,
      openWorkout,
      start,
      lastUsedText
    }
  }
})
</script>
