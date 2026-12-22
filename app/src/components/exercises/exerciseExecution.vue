<template>
  <ui-list-group
    v-if="steps.length > 0 || editable"
    :caption="t('exercises.detail.execution')"
    test-id="exercise-execution"
  >
    <ui-list-row
      v-for="(step, index) in steps"
      :key="index"
      :label="t('exercises.detail.executionStep', { number: index + 1 })"
      :description="step"
      wrap
      :clickable="false"
      :test-id="`exercise-execution-step-${index + 1}`"
    />
    <ui-list-row
      v-if="editable"
      :label="t('exercises.detail.editExecution')"
      :description="steps.length === 0 ? t('exercises.detail.executionEmpty') : undefined"
      :icon="icons.action.edit"
      chevron
      test-id="exercise-execution-edit"
      @click="editOpen = true"
    />
  </ui-list-group>
  <ui-sheet
    v-if="editable"
    v-model="editOpen"
    :title="t('exercises.detail.execution')"
    :close-label="t('exercises.close')"
    :before-close="dirtyGuard.commitBeforeLeave"
    test-id="exercise-execution-sheet"
  >
    <ui-text-input
      v-bind="fieldPatch.bind('description')"
      autogrow
      :label="t('exercises.detail.execution')"
      :placeholder="t('exercises.detail.executionHint')"
      test-id="exercise-execution-input"
    />
  </ui-sheet>
</template>

<script>
import { computed, defineComponent, ref, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiListGroup, UiListRow, UiSheet, UiTextInput, icons, useDirtyGuard, useFieldPatch } from '@schwarzentracker/ui-kit'
import { patchExercise } from '../../exercises/exerciseStore.js'

// One step per line; a typed "1." numbering is dropped, the list numbers the steps itself
const toSteps = description => description.split('\n').map(line => line.replace(/^\s*\d+[.)]\s*/, '').trim()).filter(Boolean)

export default defineComponent({
  name: 'ExerciseExecution',

  components: { UiListGroup, UiListRow, UiSheet, UiTextInput },

  props: {
    exercise: { type: Object, required: true },
    // Steps only, without the edit row and sheet (exercise details in the running workout)
    readonly: { type: Boolean, default: false }
  },

  setup (props) {
    const { t } = useI18n()
    const exercise = toRef(props, 'exercise')
    const editOpen = ref(false)

    const fieldPatch = useFieldPatch({
      model: exercise,
      patch: payload => patchExercise(exercise.value, payload),
      errorText: () => t('errors.generic')
    })
    const dirtyGuard = useDirtyGuard({ fieldPatch })

    const steps = computed(() => toSteps(exercise.value.description))
    const editable = computed(() => !exercise.value.isSystem && !props.readonly)

    return { t, icons, editOpen, fieldPatch, dirtyGuard, steps, editable }
  }
})
</script>
