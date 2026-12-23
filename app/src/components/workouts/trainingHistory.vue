<template>
  <section data-test="training-history">
    <ui-list-group
      v-for="group in historyGroups(t, workouts, Date.now())"
      :key="group.key"
      class="ui-mt-large"
      cards
      :caption="group.caption"
      :test-id="`training-group-${group.key}`"
    >
      <ui-list-row
        v-for="workout in group.workouts"
        :key="workout.id"
        :label="workout.planName"
        :description="description(workout)"
        :to="`/training/workouts/${workout.id}`"
        :test-id="`training-row-${workout.id}`"
      >
        <template #start>
          <muscle-figure
            :values="workout.muscleSets"
            :test-id="`training-row-${workout.id}-muscles`"
          />
        </template>
        <template #badge>
          <ui-status-badge
            v-if="workout.dayType"
            tone="info"
            :label="t(`dayTypes.${workout.dayType}`)"
            :data-test="`training-row-${workout.id}-day`"
          />
          <ui-status-badge
            v-if="workout.status === WORKOUT_STATUSES.abandoned"
            tone="negative"
            :label="t('training.history.abandoned')"
            :data-test="`training-row-${workout.id}-abandoned`"
          />
          <ui-status-badge
            v-if="failedIds.has(workout.id)"
            tone="negative"
            :label="t('training.history.unsent')"
            :data-test="`training-row-${workout.id}-unsent`"
          />
        </template>
      </ui-list-row>
    </ui-list-group>
  </section>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiListGroup, UiListRow, UiStatusBadge } from '@schwarzentracker/ui-kit'
import { workoutDurationMs } from '../../workouts/workoutMetrics.js'
import { WORKOUT_STATUSES } from '../../workouts/workoutOptions.js'
import MuscleFigure from '../display/muscleFigure.vue'
import { dayText, historyGroups, shortDurationText } from './trainingFormat.js'

// One card per workout like in the plan list, grouped by week and month
export default defineComponent({
  name: 'TrainingHistory',

  components: { MuscleFigure, UiListGroup, UiListRow, UiStatusBadge },

  props: {
    // Completed and abandoned workouts of listWorkouts, newest first
    workouts: { type: Array, required: true },
    // Ids of the workouts with a failed outbox entry of the workout or one of its sets
    failedIds: { type: Set, required: true }
  },

  setup () {
    const { t } = useI18n()

    // "Gestern · 1:04 h · 18/18 Sätze"
    const description = workout => [
      dayText(t, workout.startedAt, Date.now()),
      shortDurationText(t, workoutDurationMs(workout)),
      t('training.history.sets', { done: workout.setsDone, total: workout.setsTotal })
    ].join(' · ')

    return { t, WORKOUT_STATUSES, historyGroups, description }
  }
})
</script>
