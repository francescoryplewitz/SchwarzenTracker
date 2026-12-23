<template>
  <ui-list-group
    v-if="exercise.isSystem"
    :caption="t('exercises.detail.details')"
    test-id="exercise-fields"
  >
    <ui-list-row
      :label="t('exercises.detail.summary')"
      :icon="icons.data.note"
      :description="exercise.summary"
      wrap
      :clickable="false"
      test-id="exercise-field-summary"
    />
    <ui-list-row
      :label="t('exercises.detail.primaryMuscles')"
      :icon="icons.tracker.muscle"
      :description="muscleText(exercise.primaryMuscles)"
      wrap
      :clickable="false"
      test-id="exercise-field-primary-muscles"
    />
    <ui-list-row
      v-if="exercise.secondaryMuscles.length > 0"
      :label="t('exercises.detail.secondaryMuscles')"
      :icon="icons.tracker.muscle"
      :description="muscleText(exercise.secondaryMuscles)"
      wrap
      :clickable="false"
      test-id="exercise-field-secondary-muscles"
    />
    <ui-field-row
      :label="t('exercises.detail.category')"
      :icon="icons.tracker.category"
      :description="t(`categories.${exercise.category}`)"
      test-id="exercise-field-category"
    />
    <ui-field-row
      :label="t('exercises.detail.equipment')"
      :icon="icons.tracker.equipment"
      :description="equipmentLabel"
      test-id="exercise-field-equipment"
    />
    <ui-field-row
      :label="t('exercises.detail.laterality')"
      :icon="icons.tracker.exercise"
      :description="t(`laterality.${exercise.laterality}`)"
      test-id="exercise-field-laterality"
    />
    <ui-field-row
      :label="t('exercises.detail.rest')"
      :icon="icons.tracker.rest"
      :description="restLabel"
      test-id="exercise-field-rest"
    />
  </ui-list-group>
  <ui-list-group
    v-else
    :caption="t('exercises.detail.general')"
    test-id="exercise-fields"
  >
    <ui-field-row
      :label="t('exercises.detail.name')"
      :icon="icons.action.edit"
      :description="exercise.name"
      editable
      :sheet-title="t('exercises.detail.name')"
      :close-label="t('exercises.close')"
      :before-close="dirtyGuard.commitBeforeLeave"
      test-id="exercise-field-name"
    >
      <template #default="{ close }">
        <ui-text-input
          v-bind="fieldPatch.bind('name')"
          :label="t('exercises.detail.name')"
          test-id="exercise-field-name-input"
          @commit="close"
        />
      </template>
    </ui-field-row>
    <ui-select-field
      v-bind="fieldPatch.bind('category')"
      appearance="row"
      :icon="icons.tracker.category"
      :label="t('exercises.detail.category')"
      :options="categoryOptions"
      :sheet-title="t('exercises.detail.category')"
      :close-label="t('exercises.close')"
      :empty-text="t('exercises.noOptions')"
      test-id="exercise-field-category"
    />
    <ui-select-field
      v-bind="fieldPatch.bind('muscleGroups')"
      appearance="row"
      multiple
      :icon="icons.tracker.muscle"
      :label="t('exercises.detail.muscleGroups')"
      :options="muscleOptions"
      :sheet-title="t('exercises.detail.muscleGroups')"
      :close-label="t('exercises.close')"
      :empty-text="t('exercises.noOptions')"
      test-id="exercise-field-muscles"
    />
    <ui-select-field
      v-bind="fieldPatch.bind('equipment')"
      appearance="row"
      :icon="icons.tracker.equipment"
      :label="t('exercises.detail.equipment')"
      :options="equipmentOptions"
      :sheet-title="t('exercises.detail.equipment')"
      :close-label="t('exercises.close')"
      :empty-text="t('exercises.noOptions')"
      test-id="exercise-field-equipment"
    />
    <ui-select-field
      v-bind="fieldPatch.bind('laterality')"
      appearance="row"
      :icon="icons.tracker.exercise"
      :label="t('exercises.detail.laterality')"
      :options="lateralityOptions"
      :sheet-title="t('exercises.detail.laterality')"
      :close-label="t('exercises.close')"
      :empty-text="t('exercises.noOptions')"
      test-id="exercise-field-laterality"
    />
    <ui-list-row
      :label="t('exercises.detail.rest')"
      :icon="icons.tracker.rest"
      :description="restLabel"
      chevron
      test-id="exercise-field-rest"
      @click="restOpen = true"
    />
    <ui-field-row
      :label="t('exercises.detail.videoUrl')"
      :icon="icons.action.external"
      :description="exercise.videoUrl || t('exercises.detail.notSet')"
      editable
      :sheet-title="t('exercises.detail.videoUrl')"
      :close-label="t('exercises.close')"
      :before-close="dirtyGuard.commitBeforeLeave"
      test-id="exercise-field-video"
    >
      <template #default="{ close }">
        <ui-text-input
          v-bind="fieldPatch.bind('videoUrl')"
          :label="t('exercises.detail.videoUrl')"
          test-id="exercise-field-video-input"
          @commit="close"
        />
      </template>
    </ui-field-row>
  </ui-list-group>
  <ui-number-picker-sheet
    v-if="!exercise.isSystem"
    v-model:open="restOpen"
    :model-value="rest.modelValue ?? 0"
    :title="t('exercises.detail.rest')"
    :unit-label="t('exercises.detail.seconds')"
    :min="0"
    :max="600"
    :step="15"
    :done-label="t('exercises.detail.done')"
    :close-label="t('exercises.close')"
    :direct-input-hint="t('exercises.detail.directInput')"
    :integer-label="t('exercises.detail.seconds')"
    :fraction-label="t('exercises.detail.seconds')"
    test-id="exercise-rest-picker"
    @update:model-value="rest['onUpdate:modelValue']"
    @commit="rest.onCommit"
  />
</template>

<script>
import { computed, defineComponent, ref, toRef } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiFieldRow, UiListGroup, UiListRow, UiNumberPickerSheet, UiSelectField, UiTextInput, icons, useDirtyGuard, useFieldPatch, useUiFormat
} from '@schwarzentracker/ui-kit'
import { rules } from '@schwarzentracker/ui-kit/validation'
import { patchExercise } from '../../exercises/exerciseStore.js'
import { categories, equipments, lateralities, muscleGroups, toOptions } from './exerciseOptions.js'

export default defineComponent({
  name: 'ExerciseFields',

  components: { UiFieldRow, UiListGroup, UiListRow, UiNumberPickerSheet, UiSelectField, UiTextInput },

  props: {
    exercise: { type: Object, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const { formatDuration } = useUiFormat()
    const exercise = toRef(props, 'exercise')
    const restOpen = ref(false)

    const fieldPatch = useFieldPatch({
      model: exercise,
      patch: payload => patchExercise(exercise.value, payload),
      rules: {
        name: [rules.required(t('exercises.create.nameRequired'))],
        videoUrl: [rules.url(t('exercises.detail.videoUrlInvalid'))]
      },
      errorText: () => t('errors.generic')
    })
    const dirtyGuard = useDirtyGuard({ fieldPatch })
    onBeforeRouteLeave(() => dirtyGuard.commitBeforeLeave())

    const rest = computed(() => fieldPatch.bind('recommendedRestSeconds'))
    const restLabel = computed(() => (exercise.value.recommendedRestSeconds == null
      ? t('exercises.detail.notSet')
      : t('exercises.detail.restValue', { time: formatDuration(exercise.value.recommendedRestSeconds) })))
    const equipmentLabel = computed(() => (exercise.value.equipment == null
      ? t('exercises.detail.noEquipment')
      : t(`equipment.${exercise.value.equipment}`)))

    const muscleText = muscles => muscles.map(key => t(`muscles.${key}`)).join(', ')

    const categoryOptions = computed(() => toOptions(t, 'categories', categories))
    const lateralityOptions = computed(() => toOptions(t, 'laterality', lateralities))
    const muscleOptions = computed(() => toOptions(t, 'muscleGroups', muscleGroups))
    const equipmentOptions = computed(() => [
      { value: null, label: t('exercises.detail.noEquipment') },
      ...toOptions(t, 'equipment', equipments)
    ])

    return { t, icons, fieldPatch, dirtyGuard, rest, restOpen, restLabel, equipmentLabel, muscleText, categoryOptions, lateralityOptions, muscleOptions, equipmentOptions }
  }
})
</script>
