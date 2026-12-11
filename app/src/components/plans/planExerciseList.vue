<template>
  <ui-list-group
    :caption="t('plans.detail.exercises', plan.exercises.length)"
    test-id="plan-exercises"
  >
    <ui-list-row
      v-for="(planExercise, index) in plan.exercises"
      :key="planExercise.id"
      :number="index + 1"
      :label="planExercise.exercise.name"
      :description="targetsSummary(t, format, planExercise)"
      :chevron="!plan.isSystem"
      :to="`/plans/${plan.id}/exercises/${planExercise.id}`"
      :test-id="`plan-exercise-row-${planExercise.id}`"
    >
      <template #badge>
        <ui-status-badge
          v-if="planExercise.dayType !== 'BOTH'"
          tone="info"
          :dot="false"
          :label="t(`dayTypes.${planExercise.dayType}`)"
          :data-test="`plan-exercise-row-${planExercise.id}-day`"
        />
        <q-icon
          v-if="planExercise.notes"
          :name="icons.data.note"
          :aria-label="t('plans.detail.note')"
          role="img"
          :data-test="`plan-exercise-row-${planExercise.id}-note`"
        />
      </template>
    </ui-list-row>
    <ui-list-row
      v-if="!plan.isSystem"
      :label="t('plans.detail.addExercise')"
      :icon="icons.action.add"
      tone="accent"
      chevron
      test-id="plan-exercise-add"
      @click="$emit('add')"
    />
  </ui-list-group>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiListGroup, UiListRow, UiStatusBadge, icons, useUiFormat } from '@schwarzentracker/ui-kit'
import { targetsSummary } from './planOptions.js'

export default defineComponent({
  name: 'PlanExerciseList',

  components: { UiListGroup, UiListRow, UiStatusBadge },

  props: {
    plan: { type: Object, required: true }
  },

  emits: ['add'],

  setup () {
    const { t } = useI18n()
    const format = useUiFormat()

    return { t, icons, format, targetsSummary }
  }
})
</script>
