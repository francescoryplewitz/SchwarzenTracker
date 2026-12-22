<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('plans.detail.rename')"
    :close-label="t('plans.close')"
    :before-close="dirtyGuard.commitBeforeLeave"
    test-id="plan-name-sheet"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <ui-text-input
      v-bind="fieldPatch.bind('name')"
      :label="t('plans.detail.name')"
      test-id="plan-name-input"
      @commit="close"
    />
  </ui-sheet>
</template>

<script>
import { defineComponent, toRef } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiSheet, UiTextInput, useDirtyGuard, useFieldPatch } from '@schwarzentracker/ui-kit'
import { rules } from '@schwarzentracker/ui-kit/validation'
import { patchPlan } from '../../plans/planStore.js'

// Renames an own plan; Enter or closing the sheet saves, an empty name keeps it open with a message
export default defineComponent({
  name: 'PlanNameSheet',

  components: { UiSheet, UiTextInput },

  props: {
    modelValue: { type: Boolean, default: false },
    plan: { type: Object, required: true }
  },

  emits: ['update:modelValue'],

  setup (props, { emit }) {
    const { t } = useI18n()
    const plan = toRef(props, 'plan')

    const fieldPatch = useFieldPatch({
      model: plan,
      patch: payload => patchPlan(plan.value, payload),
      rules: { name: [rules.required(t('plans.create.nameRequired'))] },
      errorText: () => t('errors.generic')
    })
    const dirtyGuard = useDirtyGuard({ fieldPatch })
    onBeforeRouteLeave(() => dirtyGuard.commitBeforeLeave())

    // Same guard as the close button and the swipe
    const close = async () => {
      if (await dirtyGuard.commitBeforeLeave()) {
        emit('update:modelValue', false)
      }
    }

    return { t, fieldPatch, dirtyGuard, close }
  }
})
</script>
