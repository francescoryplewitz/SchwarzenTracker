<template>
  <div class="plan-overview-targets">
    <div class="plan-overview-targets__values">
      <ui-value-button
        plain
        size="large"
        :static="!editable"
        :label="t('plans.exercise.reps')"
        :value="repsLabel(planExercise)"
        :unit="t('plans.exercise.repsUnit')"
        test-id="plan-exercise-reps"
        @click="openPicker = 'reps'"
      />
      <span class="plan-overview-targets__muted">×</span>
      <ui-value-button
        plain
        size="large"
        :static="!editable"
        :label="t('plans.exercise.weight')"
        :value="planExercise.targetWeight == null ? '–' : formatNumber(planExercise.targetWeight)"
        :unit="t('plans.exercise.weightUnit')"
        test-id="plan-exercise-weight"
        @click="openPicker = 'weight'"
      />
    </div>
    <div class="plan-overview-targets__sets">
      <ui-icon-button
        v-if="editable"
        :label="t('plans.exercise.removeSet')"
        :icon="icons.action.remove"
        :disable="planExercise.sets === planExerciseLimits.sets.min"
        data-test="plan-exercise-sets-minus"
        @click="changeSets(-1)"
      />
      <div class="plan-overview-targets__sets-main">
        <div
          class="plan-overview-targets__bars"
          aria-hidden="true"
        >
          <span
            v-for="set in planExercise.sets"
            :key="set"
            class="plan-overview-targets__bar"
          />
        </div>
        <span
          class="plan-overview-targets__muted"
          aria-live="polite"
          data-test="plan-exercise-sets"
        ><span class="plan-overview-targets__count ui-num">{{ planExercise.sets }}</span> {{ t('plans.exercise.setsUnit', planExercise.sets) }}</span>
      </div>
      <ui-icon-button
        v-if="editable"
        :label="t('plans.exercise.addSet')"
        :icon="icons.action.add"
        :disable="planExercise.sets === planExerciseLimits.sets.max"
        data-test="plan-exercise-sets-plus"
        @click="changeSets(1)"
      />
    </div>
    <div class="plan-overview-targets__rests">
      <span
        v-for="field in rests"
        :key="field.key"
        class="plan-overview-targets__rest"
      >
        <ui-icon
          v-if="field.icon"
          class="plan-overview-targets__icon"
          :name="field.icon"
        />
        {{ field.text }}
        <ui-value-button
          plain
          :static="!editable"
          :prefilled="field.seconds == null"
          :label="field.label"
          :value="formatDuration(field.seconds ?? restSecondsOf(planExercise))"
          unit=""
          :test-id="`plan-exercise-${field.key}`"
          @click="openPicker = field.key"
        />
      </span>
    </div>
  </div>
  <ui-field-row
    v-if="editable || planExercise.notes"
    :label="t(planExercise.notes ? 'plans.exercise.note' : 'plans.exercise.addNote')"
    :icon="icons.data.note"
    :description="planExercise.notes ?? undefined"
    wrap
    :editable="editable"
    :sheet-title="t('plans.exercise.note')"
    :close-label="t('plans.close')"
    :before-close="dirtyGuard.commitBeforeLeave"
    test-id="plan-exercise-note"
  >
    <ui-text-input
      v-bind="fieldPatch.bind('notes')"
      :label="t('plans.exercise.note')"
      autogrow
      test-id="plan-exercise-note-input"
    />
  </ui-field-row>
  <template v-if="editable">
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
      v-for="field in rests"
      :key="field.key"
      :open="openPicker === field.key"
      :model-value="field.seconds"
      :title="field.label"
      :unit-label="t('plans.exercise.restUnit')"
      :empty-label="t('plans.exercise.restDefault')"
      :empty-start="restSecondsOf(planExercise)"
      format="duration"
      v-bind="pickerProps(field.name)"
      :test-id="`plan-exercise-${field.key}-picker`"
      @update:open="closePicker"
      @update:model-value="field.bound['onUpdate:modelValue']"
      @commit="field.bound.onCommit"
    />
  </template>
</template>

<script>
import { computed, defineComponent, ref, toRef } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  UiFieldRow, UiIcon, UiIconButton, UiNumberPickerSheet, UiTextInput, UiValueButton, icons, useDirtyGuard, useFieldPatch, useUiFormat
} from '@schwarzentracker/ui-kit'
import { patchPlanExercise } from '../../plans/planStore.js'
import { restSecondsOf } from '../../plans/planMetrics.js'
import { planExerciseLimits, repsLabel } from './planOptions.js'

// Targets of a plan exercise in its open card: repetitions and weight large as in the guided workout, one bar per set
// between minus and plus (saved at once), the rests and the note. The values open their picker, the note its sheet.
export default defineComponent({
  name: 'PlanOverviewTargets',

  components: { UiFieldRow, UiIcon, UiIconButton, UiNumberPickerSheet, UiTextInput, UiValueButton },

  props: {
    planExercise: { type: Object, required: true },
    // false for a system plan (#20): values only
    editable: { type: Boolean, required: true }
  },

  setup (props) {
    const { t } = useI18n()
    const { formatNumber, formatDuration } = useUiFormat()
    const planExercise = toRef(props, 'planExercise')
    // Key of the open picker, null while all are closed
    const openPicker = ref(null)

    const fieldPatch = useFieldPatch({
      model: planExercise,
      patch: payload => patchPlanExercise(planExercise.value, payload),
      errorText: () => t('errors.generic')
    })
    const dirtyGuard = useDirtyGuard({ fieldPatch })
    onBeforeRouteLeave(() => dirtyGuard.commitBeforeLeave())

    const weight = computed(() => fieldPatch.bind('targetWeight'))

    // An unset rest shows the rest that applies in muted, an unset warm-up rest the rest between the sets
    const rests = computed(() => [
      {
        key: 'rest',
        name: 'restSeconds',
        icon: icons.tracker.rest,
        text: t('plans.exercise.rest'),
        label: t('plans.exercise.rest'),
        seconds: planExercise.value.restSeconds,
        bound: fieldPatch.bind('restSeconds')
      },
      {
        key: 'warmup',
        name: 'warmupRestSeconds',
        text: t('plans.exercise.afterWarmup'),
        label: t('plans.exercise.warmupRest'),
        seconds: planExercise.value.warmupRestSeconds,
        bound: fieldPatch.bind('warmupRestSeconds')
      }
    ])

    const changeSets = step => patchPlanExercise(planExercise.value, { sets: planExercise.value.sets + step })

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

    const closePicker = () => {
      openPicker.value = null
    }

    return {
      t,
      icons,
      formatNumber,
      formatDuration,
      openPicker,
      closePicker,
      fieldPatch,
      dirtyGuard,
      weight,
      rests,
      changeSets,
      saveReps,
      pickerProps,
      planExerciseLimits,
      repsLabel,
      restSecondsOf
    }
  }
})
</script>

<style lang="scss">
.plan-overview-targets {
  padding: 0 var(--ui-space-large);
  font-family: var(--ui-font-family);
  font-size: var(--ui-font-text);
}

.plan-overview-targets__values {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: var(--ui-space-large);
  padding-bottom: var(--ui-space-large);
}

.plan-overview-targets__muted,
.plan-overview-targets__rests {
  color: var(--ui-text-muted);
}

.plan-overview-targets__sets {
  display: flex;
  align-items: center;
  gap: var(--ui-space-large);
}

.plan-overview-targets__sets-main {
  flex: 1;
  text-align: center;
}

.plan-overview-targets__bars {
  display: flex;
  gap: var(--ui-space-small);
  margin-bottom: var(--ui-space-small);
}

.plan-overview-targets__bar {
  flex: 1;
  height: 10px;
  border-radius: var(--ui-radius-round);
  background: var(--ui-accent);
}

.plan-overview-targets__count {
  color: var(--ui-text);
}

.plan-overview-targets__rests {
  display: flex;
  flex-wrap: wrap;
  justify-content: space-between;
  gap: 0 var(--ui-space-small);
  margin-top: var(--ui-space-small);
}

.plan-overview-targets__rest {
  display: flex;
  align-items: center;
  gap: var(--ui-space-small);
}

.plan-overview-targets__icon {
  font-size: 22px;
}
</style>
