<template>
  <ui-list-group
    :caption="t('plans.exercise.targets')"
    test-id="plan-exercise-targets"
  >
    <ui-list-row
      v-for="row in rows"
      :key="row.key"
      :label="row.label"
      :icon="row.icon"
      :description="row.value"
      :chevron="editable"
      :clickable="editable"
      :test-id="`plan-exercise-${row.key}`"
      @click="openPicker = row.key"
    />
    <ui-select-field
      v-if="editable"
      v-bind="fieldPatch.bind('dayType')"
      appearance="row"
      :icon="icons.tracker.day"
      :label="t('plans.exercise.day')"
      :options="dayTypeOptions(t)"
      :sheet-title="t('plans.exercise.day')"
      :close-label="t('plans.close')"
      :empty-text="t('plans.noOptions')"
      test-id="plan-exercise-day"
    />
    <ui-list-row
      v-else
      :label="t('plans.exercise.day')"
      :icon="icons.tracker.day"
      :description="t(`dayTypes.${planExercise.dayType}`)"
      :clickable="false"
      test-id="plan-exercise-day"
    />
  </ui-list-group>
  <template v-if="editable">
    <ui-number-picker-sheet
      :open="openPicker === 'sets'"
      :model-value="planExercise.sets"
      :title="t('plans.exercise.sets')"
      :unit-label="t('plans.exercise.sets')"
      v-bind="pickerProps('sets')"
      test-id="plan-exercise-sets-picker"
      @update:open="closePicker"
      @update:model-value="sets['onUpdate:modelValue']"
      @commit="sets.onCommit"
    />
    <ui-number-picker-sheet
      :open="openPicker === 'reps'"
      :model-value="[planExercise.minReps, planExercise.maxReps]"
      :title="t('plans.exercise.reps')"
      :unit-label="t('plans.exercise.repsUnit')"
      :hint="t('plans.exercise.repsHint')"
      range
      :min-label="t('plans.exercise.min')"
      :max-label="t('plans.exercise.max')"
      :range-separator="t('plans.exercise.rangeSeparator')"
      v-bind="pickerProps('reps')"
      test-id="plan-exercise-reps-picker"
      @update:open="closePicker"
      @update:model-value="saveReps"
    />
    <ui-number-picker-sheet
      :open="openPicker === 'weight'"
      :model-value="planExercise.targetWeight"
      :title="t('plans.exercise.weight')"
      :unit-label="t('plans.exercise.weightUnit')"
      :empty-label="t('plans.exercise.noTarget')"
      v-bind="pickerProps('targetWeight')"
      test-id="plan-exercise-weight-picker"
      @update:open="closePicker"
      @update:model-value="weight['onUpdate:modelValue']"
      @commit="weight.onCommit"
    />
    <ui-number-picker-sheet
      :open="openPicker === 'rest'"
      :model-value="planExercise.restSeconds"
      :title="t('plans.exercise.rest')"
      :unit-label="t('plans.exercise.restUnit')"
      :empty-label="t('plans.exercise.restDefault')"
      :empty-start="restSecondsOf(planExercise)"
      format="duration"
      v-bind="pickerProps('restSeconds')"
      test-id="plan-exercise-rest-picker"
      @update:open="closePicker"
      @update:model-value="rest['onUpdate:modelValue']"
      @commit="rest.onCommit"
    />
    <ui-number-picker-sheet
      :open="openPicker === 'warmup'"
      :model-value="planExercise.warmupRestSeconds"
      :title="t('plans.exercise.warmupRest')"
      :unit-label="t('plans.exercise.restUnit')"
      :empty-label="t('plans.exercise.restDefault')"
      :empty-start="restSecondsOf(planExercise)"
      format="duration"
      v-bind="pickerProps('warmupRestSeconds')"
      test-id="plan-exercise-warmup-picker"
      @update:open="closePicker"
      @update:model-value="warmup['onUpdate:modelValue']"
      @commit="warmup.onCommit"
    />
  </template>
</template>

<script>
import { computed, defineComponent, ref, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  UiListGroup, UiListRow, UiNumberPickerSheet, UiSelectField, icons, useFieldPatch, useUiFormat
} from '@schwarzentracker/ui-kit'
import { patchPlanExercise } from '../../plans/planStore.js'
import { restSecondsOf } from '../../plans/planMetrics.js'
import { dayTypeOptions, planExerciseLimits, repsLabel } from './planOptions.js'

export default defineComponent({
  name: 'PlanExerciseTargets',

  components: { UiListGroup, UiListRow, UiNumberPickerSheet, UiSelectField },

  props: {
    planExercise: { type: Object, required: true },
    // false for a system plan (#20): values only, no pickers
    editable: { type: Boolean, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const { formatNumber, formatDuration } = useUiFormat()
    const planExercise = toRef(props, 'planExercise')
    // Key of the open picker row, null while all are closed
    const openPicker = ref(null)

    const fieldPatch = useFieldPatch({
      model: planExercise,
      patch: payload => patchPlanExercise(planExercise.value, payload),
      errorText: () => t('errors.generic')
    })

    const sets = computed(() => fieldPatch.bind('sets'))
    const weight = computed(() => fieldPatch.bind('targetWeight'))
    const rest = computed(() => fieldPatch.bind('restSeconds'))
    const warmup = computed(() => fieldPatch.bind('warmupRestSeconds'))

    // Min and max are one value of the range picker and are saved together, so the server never sees min above max
    const saveReps = ([minReps, maxReps]) => patchPlanExercise(planExercise.value, { minReps, maxReps })

    // Texts every picker needs plus the limits of its field (#12)
    const pickerProps = field => ({
      ...planExerciseLimits[field],
      doneLabel: t('plans.done'),
      closeLabel: t('plans.close'),
      directInputHint: t('plans.exercise.directInput'),
      integerLabel: t('plans.exercise.integer'),
      fractionLabel: t('plans.exercise.fraction')
    })

    const weightValue = () => (planExercise.value.targetWeight == null
      ? t('plans.exercise.noTarget')
      : t('plans.targets.weight', { weight: formatNumber(planExercise.value.targetWeight) }))

    // An unset rest shows the rest that applies, an unset warm-up rest the rest between the sets
    const restValue = seconds => (seconds == null
      ? t('plans.exercise.restDefaultValue', { time: formatDuration(restSecondsOf(planExercise.value)) })
      : formatDuration(seconds))

    const rows = computed(() => [
      { key: 'sets', label: t('plans.exercise.sets'), icon: icons.tracker.sets, value: String(planExercise.value.sets) },
      { key: 'reps', label: t('plans.exercise.reps'), icon: icons.tracker.reps, value: repsLabel(planExercise.value) },
      { key: 'weight', label: t('plans.exercise.weight'), icon: icons.tracker.weight, value: weightValue() },
      { key: 'rest', label: t('plans.exercise.rest'), icon: icons.tracker.rest, value: restValue(planExercise.value.restSeconds) },
      { key: 'warmup', label: t('plans.exercise.warmupRest'), icon: icons.tracker.rest, value: restValue(planExercise.value.warmupRestSeconds) }
    ])

    const closePicker = () => {
      openPicker.value = null
    }

    return {
      t, icons, fieldPatch, sets, weight, rest, warmup, saveReps, pickerProps, rows, openPicker, closePicker, dayTypeOptions, restSecondsOf
    }
  }
})
</script>
