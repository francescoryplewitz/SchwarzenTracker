<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('workout.feedback.title', { exercise: exercise.name })"
    :subtitle="t('workout.feedback.subtitle')"
    :close-label="t('workout.feedback.close')"
    test-id="workout-feedback"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <ui-list-group>
      <ui-list-row
        v-for="option in options"
        :key="option.value"
        :label="t(`workout.feedback.${option.value}`)"
        :description="t(option.description)"
        :icon="option.icon"
        :icon-tone="option.tone"
        :selected="exercise.executionFeedback === option.value"
        :test-id="`workout-feedback-${option.value}`"
        @click="choose(option.value)"
      />
    </ui-list-group>
    <template #footer>
      <ui-action-button
        block
        tone="secondary"
        :label="t('workout.feedback.skip')"
        data-test="workout-feedback-skip"
        @click="$emit('update:modelValue', false)"
      />
    </template>
  </ui-sheet>
</template>

<script>
import { defineComponent } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiListGroup, UiListRow, UiSheet, icons } from '@schwarzentracker/ui-kit'
import { setExecutionFeedback } from '../../exercises/exerciseStore.js'

const options = [
  { value: 'POSITIVE', description: 'workout.feedback.positiveDescription', icon: icons.tracker.feedbackClean, tone: 'positive' },
  { value: 'NEGATIVE', description: 'workout.feedback.negativeDescription', icon: icons.tracker.feedbackIssue, tone: 'warning' }
]

// Execution feedback of an exercise (#4, #16): after its last set or from the feedback icon of the card; skippable
export default defineComponent({
  name: 'WorkoutFeedbackSheet',

  components: { UiActionButton, UiListGroup, UiListRow, UiSheet },

  props: {
    modelValue: { type: Boolean, required: true },
    exercise: { type: Object, required: true }
  },

  emits: ['update:modelValue'],

  setup (props, { emit }) {
    const { t } = useI18n()

    const choose = async (value) => {
      emit('update:modelValue', false)
      await setExecutionFeedback(props.exercise, value)
    }

    return { t, options, choose }
  }
})
</script>
