<template>
  <ui-sheet
    :model-value="modelValue"
    :title="t('plans.filters.title')"
    :close-label="t('plans.close')"
    test-id="plan-filter-sheet"
    @update:model-value="$emit('update:modelValue', $event)"
  >
    <section class="q-mb-md">
      <div class="ui-eyebrow q-mb-sm">
        {{ t('plans.filters.muscleGroups') }}
      </div>
      <div class="row q-gutter-sm">
        <ui-choice-chip
          v-for="value in muscleGroups"
          :key="value"
          :label="t(`muscleGroups.${value}`)"
          :selected="state.muscleGroups.includes(value)"
          :data-test="`plan-filter-${value}`"
          @update:selected="toggleValue(state.muscleGroups, value)"
        />
      </div>
    </section>
    <ui-toggle-input
      v-model="state.onlyFavorites"
      :label="t('plans.filters.onlyFavorites')"
      test-id="plan-filter-favorites"
    />
    <ui-toggle-input
      :model-value="state.onlyOwn"
      :label="t('plans.filters.onlyOwn')"
      test-id="plan-filter-own"
      @update:model-value="setKind('onlyOwn', $event)"
    />
    <ui-toggle-input
      :model-value="state.onlySystem"
      :label="t('plans.filters.onlySystem')"
      test-id="plan-filter-system"
      @update:model-value="setKind('onlySystem', $event)"
    />
    <template #footer>
      <ui-action-button
        :label="t('plans.filters.reset')"
        tone="secondary"
        block
        data-test="plan-filter-reset"
        @click="resetFilters(state)"
      />
    </template>
  </ui-sheet>
</template>

<script>
import { defineComponent, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { UiActionButton, UiChoiceChip, UiSheet, UiToggleInput } from '@schwarzentracker/ui-kit'
import { muscleGroups } from '../exercises/exerciseOptions.js'
import { toggleValue } from '../exercises/exerciseFilters.js'
import { resetFilters } from './planFilters.js'

export default defineComponent({
  name: 'PlanFilterSheet',

  components: { UiActionButton, UiChoiceChip, UiSheet, UiToggleInput },

  props: {
    modelValue: { type: Boolean, default: false },
    // Filter state of the list page, changed in place so the list follows at once
    filters: { type: Object, required: true }
  },

  emits: ['update:modelValue'],

  setup (props) {
    const { t } = useI18n()
    const state = toRef(props, 'filters')

    // "Nur eigene" and "Nur System" exclude each other (O-8): setting one clears the other
    const setKind = (flag, value) => {
      state.value.onlyOwn = flag === 'onlyOwn' && value
      state.value.onlySystem = flag === 'onlySystem' && value
    }

    return { t, state, muscleGroups, toggleValue, resetFilters, setKind }
  }
})
</script>
