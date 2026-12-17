<template>
  <ui-list-group
    :caption="t('plans.detail.general')"
    test-id="plan-general"
  >
    <ui-field-row
      v-if="plan.isSystem"
      :label="t('plans.detail.description')"
      :icon="icons.data.description"
      :description="plan.description || t('plans.detail.notSet')"
      wrap
      test-id="plan-field-description"
    />
    <template v-else>
      <ui-field-row
        :label="t('plans.detail.name')"
        :icon="icons.action.edit"
        :description="plan.name"
        editable
        :sheet-title="t('plans.detail.name')"
        :close-label="t('plans.close')"
        :before-close="dirtyGuard.commitBeforeLeave"
        test-id="plan-field-name"
      >
        <template #default="{ close }">
          <ui-text-input
            v-bind="fieldPatch.bind('name')"
            :label="t('plans.detail.name')"
            test-id="plan-field-name-input"
            @commit="close"
          />
        </template>
      </ui-field-row>
      <ui-field-row
        :label="t('plans.detail.description')"
        :icon="icons.data.description"
        :description="plan.description || t('plans.detail.notSet')"
        wrap
        editable
        :sheet-title="t('plans.detail.description')"
        :close-label="t('plans.close')"
        :before-close="dirtyGuard.commitBeforeLeave"
        test-id="plan-field-description"
      >
        <ui-text-input
          v-bind="fieldPatch.bind('description')"
          :label="t('plans.detail.description')"
          autogrow
          test-id="plan-field-description-input"
        />
      </ui-field-row>
    </template>
    <ui-list-row
      :label="t('plans.detail.duration')"
      :icon="icons.data.duration"
      :description="`${t('plans.duration', { minutes: planDurationMinutes(plan.exercises) })} · ${t('plans.detail.durationFormula', { count: totalSets(plan) })}`"
      :clickable="false"
      test-id="plan-field-duration"
    />
  </ui-list-group>
</template>

<script>
import { defineComponent, toRef } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { UiFieldRow, UiListGroup, UiListRow, UiTextInput, icons, useDirtyGuard, useFieldPatch } from '@schwarzentracker/ui-kit'
import { rules } from '@schwarzentracker/ui-kit/validation'
import { patchPlan } from '../../plans/planStore.js'
import { planDurationMinutes } from '../../plans/planMetrics.js'
import { totalSets } from './planOptions.js'

export default defineComponent({
  name: 'PlanGeneral',

  components: { UiFieldRow, UiListGroup, UiListRow, UiTextInput },

  props: {
    plan: { type: Object, required: true }
  },

  setup (props) {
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

    return { t, icons, fieldPatch, dirtyGuard, totalSets, planDurationMinutes }
  }
})
</script>
